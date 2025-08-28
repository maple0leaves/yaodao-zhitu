# filepath: /home/xzavier/桌面/lightRAG/LightRAG/lightrag/api/routers/medical_routes.py
from __future__ import annotations

import os
import json
import uuid
import base64
from datetime import datetime
from pathlib import Path
from typing import Optional, List, Dict, Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel

from lightrag.api.utils_api import get_combined_auth_dependency
from lightrag.api.auth import auth_handler
from lightrag.api.config import get_default_host, global_args

# Reuse the existing ollama client install path to ensure availability
from lightrag.llm.ollama import ollama  # type: ignore

# New: audio analysis helpers for olfaction (闻诊)
from .audio_utils import extract_features as au_extract_features, analyze_speech_features as au_analyze, generate_llm_prompt as au_prompt


CATEGORIES = ["inspection", "olfaction", "inquiry", "palpation"]


# -------- Storage helpers --------
BASE_DIR_NAME = "medical_sessions"


def _now_iso() -> str:
    return datetime.utcnow().isoformat() + "Z"


def get_base_dir() -> Path:
    return Path(global_args.working_dir) / BASE_DIR_NAME


def init_user_storage_for(usernames: List[str]) -> None:
    base = get_base_dir()
    base.mkdir(parents=True, exist_ok=True)
    for username in usernames:
        for cat in CATEGORIES:
            (base / username / cat / "images").mkdir(parents=True, exist_ok=True)
            (base / username / cat / "sessions").mkdir(parents=True, exist_ok=True)
            (base / username / cat / "audio").mkdir(parents=True, exist_ok=True)


def initialize_medical_storage() -> None:
    """Initialize per-user storage from AUTH_ACCOUNTS on server startup."""
    usernames = list(auth_handler.accounts.keys()) if auth_handler.accounts else []
    # Only initialize configured accounts per requirement
    if usernames:
        init_user_storage_for(usernames)


# -------- Models --------
class ModelSettings(BaseModel):
    model: str = "llava:latest"
    host: str = get_default_host("ollama")
    stream: bool = False
    # New: olfaction/audio analysis related toggles
    enable_audio_enrich: bool = True
    target_sr: int = 16000


class Message(BaseModel):
    role: str  # 'user' | 'assistant'
    content: str
    timestamp: str
    # prefer storing filename on disk; keep base64 optional for backward compatibility
    image_filename: Optional[str] = None
    image_base64: Optional[str] = None
    # new: optional audio filename stored on disk
    audio_filename: Optional[str] = None


class Session(BaseModel):
    id: str
    category: str
    user: str
    created_at: str
    updated_at: str
    messages: List[Message]
    model: ModelSettings


# -------- File IO helpers --------

def _user_dir(username: str, category: str) -> Path:
    return get_base_dir() / username / category


def _settings_path(username: str) -> Path:
    return get_base_dir() / username / "model_settings.json"


def _sessions_dir(username: str, category: str) -> Path:
    return _user_dir(username, category) / "sessions"


def _images_dir(username: str, category: str) -> Path:
    return _user_dir(username, category) / "images"


def _audio_dir(username: str, category: str) -> Path:
    return _user_dir(username, category) / "audio"


def _session_file(username: str, category: str, session_id: str) -> Path:
    return _sessions_dir(username, category) / f"{session_id}.json"


# Save uploaded image to disk; return filename relative to images dir
def _save_image_file(username: str, category: str, session_id: str, original_name: Optional[str], raw: bytes) -> str:
    images_dir = _images_dir(username, category)
    images_dir.mkdir(parents=True, exist_ok=True)
    # build safe filename
    ext = None
    if original_name:
        _, ext = os.path.splitext(original_name)
    if not ext:
        ext = ".jpg"
    timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S%f")
    filename = f"{session_id}_{timestamp}{ext}"
    target = images_dir / filename
    target.write_bytes(raw)
    return filename


def _load_settings(username: str) -> ModelSettings:
    p = _settings_path(username)
    if not p.exists():
        return ModelSettings()
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        return ModelSettings(**data)
    except Exception:
        return ModelSettings()


def _save_settings(username: str, settings: ModelSettings) -> None:
    p = _settings_path(username)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(settings.model_dump_json(indent=2), encoding="utf-8")


def _save_session(session: Session) -> None:
    p = _session_file(session.user, session.category, session.id)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(session.model_dump_json(indent=2), encoding="utf-8")


def _load_session(username: str, category: str, session_id: str) -> Session:
    p = _session_file(username, category, session_id)
    if not p.exists():
        raise HTTPException(status_code=404, detail="Session not found")
    data = json.loads(p.read_text(encoding="utf-8"))
    return Session(**data)


def _list_sessions(username: str, category: str) -> List[Dict[str, Any]]:
    sd = _sessions_dir(username, category)
    if not sd.exists():
        return []
    results: List[Dict[str, Any]] = []
    for f in sorted(sd.glob("*.json"), key=lambda x: x.stat().st_mtime, reverse=True):
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            sess = Session(**data)
            preview = ""
            for m in sess.messages:
                if m.role == "user" and m.content:
                    preview = m.content[:60]
                    break
            results.append(
                {
                    "id": sess.id,
                    "category": sess.category,
                    "created_at": sess.created_at,
                    "updated_at": sess.updated_at,
                    "preview": preview,
                    "message_count": len(sess.messages),
                }
            )
        except Exception:
            continue
    return results


# -------- Helpers --------

def _get_username_from_request(request: Request) -> str:
    auth_header = request.headers.get("authorization") or request.headers.get("Authorization")
    if not auth_header:
        # Should not happen due to combined auth, but fallback
        raise HTTPException(status_code=401, detail="Authorization required")
    if not auth_header.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header")
    token = auth_header.split(" ", 1)[1]
    info = auth_handler.validate_token(token)
    return info.get("username", "unknown")


async def _ollama_chat_with_image(settings: ModelSettings, prompt: str, image_b64: Optional[str], history: List[Message], *, username: Optional[str] = None, category: Optional[str] = None) -> str:
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "LightRAG-Medical/1.0",
    }
    client = ollama.AsyncClient(host=settings.host, headers=headers)
    try:
        messages: List[Dict[str, Any]] = []
        # convert history to ollama messages
        for m in history:
            if m.role in ("user", "assistant"):
                msg: Dict[str, Any] = {"role": m.role, "content": m.content}
                # attach image from base64 or from saved file if present
                img_b64_for_turn: Optional[str] = None
                if m.role == "user":
                    if m.image_base64:
                        img_b64_for_turn = m.image_base64
                    elif username and category and m.image_filename:
                        img_path = _images_dir(username, category) / m.image_filename
                        try:
                            raw = img_path.read_bytes()
                            img_b64_for_turn = base64.b64encode(raw).decode("utf-8")
                        except Exception:
                            img_b64_for_turn = None
                if img_b64_for_turn:
                    msg["images"] = [img_b64_for_turn]
                messages.append(msg)
        # current user input
        user_msg: Dict[str, Any] = {"role": "user", "content": prompt}
        if image_b64:
            user_msg["images"] = [image_b64]
        messages.append(user_msg)

        resp = await client.chat(model=settings.model, messages=messages, stream=False)
        content = resp["message"]["content"]
        return content
    finally:
        try:
            await client._client.aclose()  # type: ignore[attr-defined]
        except Exception:
            pass


# -------- Router factory --------

def create_medical_routes(api_key: Optional[str] = None) -> APIRouter:
    router = APIRouter(prefix="/medical", tags=["medical"])
    combined_auth = get_combined_auth_dependency(api_key)

    # Settings
    @router.get("/settings", dependencies=[Depends(combined_auth)])
    async def get_settings(request: Request) -> ModelSettings:
        username = _get_username_from_request(request)
        # Ensure user storage exists
        init_user_storage_for([username])
        return _load_settings(username)

    @router.put("/settings", dependencies=[Depends(combined_auth)])
    async def update_settings(request: Request, settings: ModelSettings) -> Dict[str, str]:
        username = _get_username_from_request(request)
        init_user_storage_for([username])
        _save_settings(username, settings)
        return {"status": "ok"}

    # Sessions
    @router.get("/sessions", dependencies=[Depends(combined_auth)])
    async def list_sessions(request: Request, category: str) -> List[Dict[str, Any]]:
        if category not in CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid category")
        username = _get_username_from_request(request)
        init_user_storage_for([username])
        return _list_sessions(username, category)

    @router.get("/sessions/{session_id}", dependencies=[Depends(combined_auth)])
    async def get_session(request: Request, session_id: str, category: str) -> Session:
        if category not in CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid category")
        username = _get_username_from_request(request)
        return _load_session(username, category, session_id)

    # Protected image retrieval
    @router.get("/sessions/{session_id}/images/{filename}", dependencies=[Depends(combined_auth)])
    async def get_session_image(request: Request, session_id: str, filename: str, category: str):
        from fastapi.responses import FileResponse
        if category not in CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid category")
        username = _get_username_from_request(request)
        # Ensure session exists and belongs to user
        _ = _load_session(username, category, session_id)
        # simple guard: image filename must start with session id
        if not filename.startswith(session_id + "_"):
            raise HTTPException(status_code=400, detail="Invalid image filename")
        img_path = _images_dir(username, category) / filename
        try:
            img_path_resolved = img_path.resolve(strict=True)
        except FileNotFoundError:
            raise HTTPException(status_code=404, detail="Image not found")
        # ensure it is inside images dir
        if img_path_resolved.parent != _images_dir(username, category).resolve():
            raise HTTPException(status_code=400, detail="Invalid image path")
        return FileResponse(str(img_path_resolved))

    # Protected audio retrieval
    @router.get("/sessions/{session_id}/audio/{filename}", dependencies=[Depends(combined_auth)])
    async def get_session_audio(request: Request, session_id: str, filename: str, category: str):
        from fastapi.responses import FileResponse
        if category not in CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid category")
        username = _get_username_from_request(request)
        # Ensure session exists
        _ = _load_session(username, category, session_id)
        if not filename.startswith(session_id + "_"):
            raise HTTPException(status_code=400, detail="Invalid audio filename")
        a_path = _audio_dir(username, category) / filename
        try:
            a_path_resolved = a_path.resolve(strict=True)
        except FileNotFoundError:
            raise HTTPException(status_code=404, detail="Audio not found")
        if a_path_resolved.parent != _audio_dir(username, category).resolve():
            raise HTTPException(status_code=400, detail="Invalid audio path")
        return FileResponse(str(a_path_resolved))

    # Analyze image + prompt to start a new session (inspection)
    @router.post("/inspection/analyze", dependencies=[Depends(combined_auth)])
    async def analyze_inspection(
        request: Request,
        image: UploadFile = File(...),
        prompt: str = Form(""),
    ) -> Dict[str, Any]:
        username = _get_username_from_request(request)
        category = "inspection"
        if image is None:
            raise HTTPException(status_code=400, detail="Image is required")

        # Read image and persist to disk
        raw = await image.read()
        # Create session id now to include in filename
        session_id = uuid.uuid4().hex
        try:
            saved_filename = _save_image_file(username, category, session_id, image.filename, raw)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to save image: {e}")
        image_b64 = base64.b64encode(raw).decode("utf-8")

        # Get settings
        settings = _load_settings(username)

        # Create session
        created = _now_iso()
        user_msg = Message(role="user", content=prompt or "", timestamp=created, image_filename=saved_filename)

        # Call model
        try:
            assistant_text = await _ollama_chat_with_image(settings, prompt or "请根据图像进行医学望诊分析。", image_b64, [], username=username, category=category)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Model error: {e}")

        assistant_msg = Message(role="assistant", content=assistant_text, timestamp=_now_iso())
        session = Session(
            id=session_id,
            category=category,
            user=username,
            created_at=created,
            updated_at=assistant_msg.timestamp,
            messages=[user_msg, assistant_msg],
            model=settings,
        )
        _save_session(session)

        return {
            "session_id": session_id,
            "assistant": assistant_msg.content,
            "session": session.model_dump(),
        }

    # Continue an existing session (any category), optional image
    @router.post("/sessions/{session_id}/message", dependencies=[Depends(combined_auth)])
    async def continue_session(
        request: Request,
        session_id: str,
        category: str = Form(...),
        prompt: str = Form(""),
        image: Optional[UploadFile] = File(None),
        # New: optional audio (闻诊)
        audio: Optional[UploadFile] = File(None),
        transcript: str = Form(""),
    ) -> Dict[str, Any]:
        if category not in CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid category")
        username = _get_username_from_request(request)
        session = _load_session(username, category, session_id)

        # Prepare inputs
        image_b64: Optional[str] = None
        saved_filename: Optional[str] = None
        # New: audio handling
        audio_filename: Optional[str] = None
        audio_prompt_suffix: str = ""
        if audio is not None:
            raw = await audio.read()
            # Save to a dedicated audio dir under user/category
            audio_dir = _audio_dir(username, category)
            audio_dir.mkdir(parents=True, exist_ok=True)
            audio_filename = f"{session_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}_{audio.filename or 'audio.webm'}"
            (audio_dir / audio_filename).write_bytes(raw)

            # If olfaction: run analysis and augment prompt
            if category == "olfaction":
                try:
                    # Respect user settings for audio analysis toggles
                    settings_for_user = _load_settings(username)
                    if getattr(settings_for_user, "enable_audio_enrich", True):
                        features = au_extract_features(str(audio_dir / audio_filename), target_sr=getattr(settings_for_user, "target_sr", 16000))
                        states = au_analyze(features)
                        audio_prompt_suffix = "\n\n" + au_prompt(states, transcript)
                except Exception as e:
                    audio_prompt_suffix = f"\n\n（音频分析失败: {e}）"

        if image is not None:
            raw = await image.read()
            try:
                saved_filename = _save_image_file(username, category, session_id, image.filename, raw)
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"Failed to save image: {e}")
            image_b64 = base64.b64encode(raw).decode("utf-8")

        now = _now_iso()
        # Append user message; store audio filename info if any
        combined_prompt = (prompt or "") + (audio_prompt_suffix or "")
        user_msg = Message(role="user", content=combined_prompt, timestamp=now, image_filename=saved_filename, audio_filename=audio_filename)
        history = session.messages

        # Call model with history
        try:
            assistant_text = await _ollama_chat_with_image(session.model, combined_prompt or "请继续分析。", image_b64, history, username=username, category=category)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Model error: {e}")

        assistant_msg = Message(role="assistant", content=assistant_text, timestamp=_now_iso())
        session.messages.extend([user_msg, assistant_msg])
        session.updated_at = assistant_msg.timestamp
        _save_session(session)

        return {
            "assistant": assistant_msg.content,
            "session": session.model_dump(),
        }

    # Start a new session for any category, optional image
    @router.post("/sessions/start", dependencies=[Depends(combined_auth)])
    async def start_session(
        request: Request,
        category: str = Form(...),
        prompt: str = Form(""),
        image: Optional[UploadFile] = File(None),
        # New: optional audio (闻诊)
        audio: Optional[UploadFile] = File(None),
        transcript: str = Form(""),
    ) -> Dict[str, Any]:
        if category not in CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid category")
        username = _get_username_from_request(request)

        # Read image to base64 if provided and persist
        image_b64: Optional[str] = None
        saved_filename: Optional[str] = None
        # Create session id now
        session_id = uuid.uuid4().hex

        # New: audio handling
        audio_filename: Optional[str] = None
        audio_prompt_suffix: str = ""
        if audio is not None:
            raw_a = await audio.read()
            audio_dir = _audio_dir(username, category)
            audio_dir.mkdir(parents=True, exist_ok=True)
            audio_filename = f"{session_id}_{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}_{audio.filename or 'audio.webm'}"
            (audio_dir / audio_filename).write_bytes(raw_a)
            if category == "olfaction":
                try:
                    settings_for_user = _load_settings(username)
                    if getattr(settings_for_user, "enable_audio_enrich", True):
                        features = au_extract_features(str(audio_dir / audio_filename), target_sr=getattr(settings_for_user, "target_sr", 16000))
                        states = au_analyze(features)
                        audio_prompt_suffix = "\n\n" + au_prompt(states, transcript)
                except Exception as e:
                    audio_prompt_suffix = f"\n\n（音频分析失败: {e}）"

        if image is not None:
            raw = await image.read()
            try:
                saved_filename = _save_image_file(username, category, session_id, image.filename, raw)
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"Failed to save image: {e}")
            image_b64 = base64.b64encode(raw).decode("utf-8")

        # Get settings
        settings = _load_settings(username)

        # Create session
        created = _now_iso()
        combined_prompt = (prompt or "") + (audio_prompt_suffix or "")
        user_msg = Message(role="user", content=combined_prompt, timestamp=created, image_filename=saved_filename, audio_filename=audio_filename)

        # Call model
        try:
            default_prompt = "请根据输入进行分析。"
            assistant_text = await _ollama_chat_with_image(settings, combined_prompt or default_prompt, image_b64, [], username=username, category=category)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Model error: {e}")

        assistant_msg = Message(role="assistant", content=assistant_text, timestamp=_now_iso())
        session = Session(
            id=session_id,
            category=category,
            user=username,
            created_at=created,
            updated_at=assistant_msg.timestamp,
            messages=[user_msg, assistant_msg],
            model=settings,
        )
        _save_session(session)

        return {
            "session_id": session_id,
            "assistant": assistant_msg.content,
            "session": session.model_dump(),
        }

    # Delete a session and its related images
    @router.delete("/sessions/{session_id}", dependencies=[Depends(combined_auth)])
    async def delete_session(request: Request, session_id: str, category: str) -> Dict[str, Any]:
        if category not in CATEGORIES:
            raise HTTPException(status_code=400, detail="Invalid category")
        username = _get_username_from_request(request)
        # Ensure session file path
        session_path = _session_file(username, category, session_id)
        if not session_path.exists():
            # Be idempotent
            return {"status": "ok", "deleted": False}
        # Remove related images whose filename starts with session id
        images_dir = _images_dir(username, category)
        try:
            for p in images_dir.glob(f"{session_id}_*"):
                try:
                    p.unlink(missing_ok=True)  # type: ignore[call-arg]
                except TypeError:
                    # For older Python without missing_ok
                    if p.exists():
                        p.unlink()
        except Exception:
            # Ignore image deletion errors, proceed to delete session json
            pass
        # Remove related audio files whose filename starts with session id
        a_dir = _audio_dir(username, category)
        try:
            for p in a_dir.glob(f"{session_id}_*"):
                try:
                    p.unlink(missing_ok=True)  # type: ignore[call-arg]
                except TypeError:
                    if p.exists():
                        p.unlink()
        except Exception:
            pass
        # Delete session json
        try:
            session_path.unlink()
        except FileNotFoundError:
            pass
        return {"status": "ok", "deleted": True}

    return router
