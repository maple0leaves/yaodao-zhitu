import os
import time
import json
from datetime import datetime
import base64
import mimetypes
from fastapi import APIRouter, Response, Depends, HTTPException, status, Header, UploadFile, File, Form
from typing import Optional
from pydantic import BaseModel
from lightrag.api.auth import auth_handler
import csv
import math

GLOBAL_COUNT = 0

# Path constants (resolve relative to this file so CWD doesn't matter)
_ROUTER_DIR = os.path.dirname(__file__)
_LIGHTRAG_ROOT = os.path.abspath(os.path.join(_ROUTER_DIR, "..", ".."))  # lightrag/
PULSE_DEMO_CSV = os.path.join(_LIGHTRAG_ROOT, "function", "pulse", "fengre_pulse.csv")

router = APIRouter(prefix="/diagnosis", tags=["diagnosis"])

@router.get("/hello", summary="Diagnosis hello test", response_description="Plain text: hello diagnosis")
async def hello_diagnosis():
	"""Simple connectivity test endpoint for SmartDiagnosis page.

	Returns the plain string 'hello diagnosis'.
	"""
	return Response(content="hello diagnosis", media_type="text/plain")


def get_current_username(authorization: Optional[str] = Header(None)) -> str:
	"""Extract current username from Bearer token if provided, else use 'guest'."""
	if authorization and authorization.lower().startswith("bearer "):
		token = authorization.split(" ", 1)[1]
		try:
			info = auth_handler.validate_token(token)
			return info.get("username", "guest")
		except HTTPException:
			raise
		except Exception:
			raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
	return "guest"


@router.post("/init_check", summary="Initialize diagnosis workspace for current user")
async def init_check(username: str = Depends(get_current_username)):
	"""Ensure user-specific folder exists and create a new session subfolder.

	Folder hierarchy:
	  lightrag/data/diagnosis/<username>/<timestamp_ms>

	Returns JSON with base user folder info and newly created session folder.
	"""
	base_dir = os.path.join("lightrag", "data", "diagnosis")
	user_dir = os.path.join(base_dir, username)
	created = False
	try:
		os.makedirs(user_dir, exist_ok=True)
		created = not any(True for _ in os.scandir(user_dir))  # empty means just created
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to ensure user directory: {e}")

	# create session subfolder with timestamp (milliseconds) ensuring uniqueness
	for _ in range(5):  # retry a few times if collision (unlikely)
		ts = str(int(time.time() * 1000))
		session_dir = os.path.join(user_dir, ts)
		try:
			os.makedirs(session_dir, exist_ok=False)
			break
		except FileExistsError:
			time.sleep(0.001)
			continue
	else:
		raise HTTPException(status_code=500, detail="Failed to create unique session folder")

	# create modality subfolders inside the session folder
	images_dir = os.path.join(session_dir, "images")
	audio_dir = os.path.join(session_dir, "audio")
	pulse_dir = os.path.join(session_dir, "pulse")
	try:
		os.makedirs(images_dir, exist_ok=True)
		os.makedirs(audio_dir, exist_ok=True)
		os.makedirs(pulse_dir, exist_ok=True)
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to create modality subfolders: {e}")

	# initialize records.json (session operation & analysis log)
	records_path = os.path.join(session_dir, "records.json")
	if not os.path.exists(records_path):
		try:
			with open(records_path, "w", encoding="utf-8") as f:
				json.dump([], f, ensure_ascii=False, indent=2)
		except Exception as e:
			raise HTTPException(status_code=500, detail=f"Failed to create records.json: {e}")

	# initialize latest.json (store ONLY the latest record per type)
	latest_path = os.path.join(session_dir, "latest.json")
	if not os.path.exists(latest_path):
		try:
			# store as list (0~N entries, at most one per type)
			with open(latest_path, "w", encoding="utf-8") as f:
				json.dump([], f, ensure_ascii=False, indent=2)
		except Exception as e:
			raise HTTPException(status_code=500, detail=f"Failed to create latest.json: {e}")

	return {
		"username": username,
		"path": user_dir,
		"created_or_empty": created,
		"session_timestamp": ts,
		"session_path": session_dir,
		"records_file": records_path,
		"latest_file": latest_path,
		"session_subdirs": {
			"images": images_dir,
			"audio": audio_dir,
			"pulse": pulse_dir,
		},
	}


@router.get("/sessions", summary="List all diagnosis sessions for current user")
async def list_sessions(username: str = Depends(get_current_username)):
	base_dir = os.path.join("lightrag", "data", "diagnosis", username)
	if not os.path.isdir(base_dir):
		return {"username": username, "sessions": []}
	sessions = []
	try:
		for entry in os.scandir(base_dir):
			if entry.is_dir() and entry.name.isdigit():
				try:
					ts = int(entry.name)
					sessions.append({"id": entry.name, "timestamp": ts})
				except ValueError:
					continue
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to list sessions: {e}")
	# sort ascending (earliest first)
	sessions.sort(key=lambda x: x["timestamp"])
	return {"username": username, "sessions": sessions}

__all__ = ["router"]


def _append_record(session_timestamp: str, username: str, record: dict):
	"""Append a record entry to the session's records.json safely.

	Each record: { time(ms), time_str, type, operation, file, analysis }
	"""
	base_session_dir = os.path.join("lightrag", "data", "diagnosis", username, session_timestamp)
	if not os.path.isdir(base_session_dir):
		return
	records_path = os.path.join(base_session_dir, "records.json")
	# load existing
	data = []
	try:
		if os.path.exists(records_path):
			with open(records_path, "r", encoding="utf-8") as f:
				data = json.load(f) or []
	except Exception:
		data = []
	# append
	data.append(record)
	# atomic-ish write for records
	tmp_path = records_path + ".tmp"
	try:
		with open(tmp_path, "w", encoding="utf-8") as f:
			json.dump(data, f, ensure_ascii=False, indent=2)
		os.replace(tmp_path, records_path)
	except Exception:
		pass

	# update latest.json (keep only latest per type) BUT exclude textual ("文字") records from latest tracking
	if record.get("type") != "文字":
		latest_path = os.path.join(base_session_dir, "latest.json")
		latest_list = []
		try:
			if os.path.exists(latest_path):
				with open(latest_path, "r", encoding="utf-8") as f:
					latest_list = json.load(f) or []
		except Exception:
			latest_list = []
		# build map by type
		by_type = {}
		for r in latest_list:
			# trust existing structure
			type_key = r.get("type")
			if type_key:
				by_type[type_key] = r
		# replace this type
		by_type[record.get("type")] = record
		new_latest = list(by_type.values())
		tmp_latest = latest_path + ".tmp"
		try:
			with open(tmp_latest, "w", encoding="utf-8") as f:
				json.dump(new_latest, f, ensure_ascii=False, indent=2)
			os.replace(tmp_latest, latest_path)
		except Exception:
			pass


@router.post("/upload/image", summary="Upload captured diagnosis image")
async def upload_image(
	session_timestamp: str = Form(..., description="Session timestamp identifier"),
	file: UploadFile = File(...),
	username: str = Depends(get_current_username),
):
	"""Store an uploaded image file under the user's session images directory.

	The file will be saved as <current_millis><original_ext?> under:
	  lightrag/data/diagnosis/<username>/<session_timestamp>/images/
	"""
	if not session_timestamp.isdigit():
		raise HTTPException(status_code=400, detail="Invalid session_timestamp")

	base_dir = os.path.join("lightrag", "data", "diagnosis", username, session_timestamp, "images")
	try:
		os.makedirs(base_dir, exist_ok=True)
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to ensure images directory: {e}")

	# Derive extension (fallback to .jpg)
	orig_name = file.filename or "capture.jpg"
	_, ext = os.path.splitext(orig_name)
	if not ext or len(ext) > 10:
		ext = ".jpg"
	filename = f"{int(time.time() * 1000)}{ext}"
	save_path = os.path.join(base_dir, filename)

	try:
		with open(save_path, "wb") as f:
			f.write(await file.read())
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to save image: {e}")

	# relative path from user root (diagnosis/<username>/...)
	rel_base = os.path.join("lightrag", "data", "diagnosis")
	relative_path = os.path.relpath(save_path, start=rel_base)
# Provide analysis text (previously separate endpoint)
	analysis = """风热感冒·图片分析诊断
【图像观察要点】
· 面颊潮红、皮肤轻度发热样泛光，提示表热偏盛；
· 口唇微红、可能伴轻度干燥，符合风热伤津表现；
· 若图像包含咽部：可见咽喉黏膜充血、红肿（若清晰可见），提示咽炎性改变；
· 眼结膜轻充血或泪阜偏红（如可见），为上呼吸道热象的常见伴随体征。
【图像所见初步解读】
结合面部及咽部热象体征，倾向“风热犯表、肺热上扰”。常与发热偏高、咽喉红痛、咳嗽痰黄、口渴等症状相吻合。
【综合判断（不代替面诊）】
风热感冒（外感风热）倾向。图像仅提供外观线索，需结合体温、咽痛程度、咳嗽痰性、全身乏力及舌脉等信息综合评估。"""
	# Log entry BEFORE returning so it is executed
	record = {
		"time": int(time.time() * 1000),
		"time_str": datetime.utcnow().isoformat() + "Z",
		"type": "图片",
		"operation": "添加",
		"file": os.path.join("images", filename),
		"analysis": analysis,
	}
	_append_record(session_timestamp, username, record)
	return {
		"username": username,
		"session_timestamp": session_timestamp,
		"filename": filename,
		"path": save_path,
		"relative_path": relative_path,
		"analysis": analysis,
		"record_logged": True,
	}


@router.post("/upload/audio", summary="Upload captured diagnosis audio")
async def upload_audio(
	session_timestamp: str = Form(..., description="Session timestamp identifier"),
	file: UploadFile = File(...),
	username: str = Depends(get_current_username),
):
	"""Store an uploaded audio file under the user's session audio directory and return optional analysis text."""
	if not session_timestamp.isdigit():
		raise HTTPException(status_code=400, detail="Invalid session_timestamp")

	base_dir = os.path.join("lightrag", "data", "diagnosis", username, session_timestamp, "audio")
	try:
		os.makedirs(base_dir, exist_ok=True)
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to ensure audio directory: {e}")

	orig_name = file.filename or "record.webm"
	_, ext = os.path.splitext(orig_name)
	if not ext or len(ext) > 10:
		ext = ".webm"
	filename = f"{int(time.time() * 1000)}{ext}"
	save_path = os.path.join(base_dir, filename)

	try:
		with open(save_path, "wb") as f:
			f.write(await file.read())
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to save audio: {e}")

	rel_base = os.path.join("lightrag", "data", "diagnosis")
	relative_path = os.path.relpath(save_path, start=rel_base)

	audio_analysis = """风热感冒·音频分析诊断\n【音频观察要点】\n· 咳声偏急、略呈燥响，提示咽喉与上呼吸道热象（风热犯肺）；\n· 咳嗽间歇期呼吸频率略增（若可辨），多与发热及上火相关；\n· 语音或发声轻度嘶哑（如可闻），常见于咽喉充血肿胀时；\n· 咳末少量黏滞音（若可闻），与痰热黏稠有关。\n【音频所见初步解读】\n结合咳声急促、燥响与可能的语音嘶哑，倾向“风热犯表、肺热上扰”。常与发热、咽喉红痛、痰黄等症状相符。\n【综合判断（不代替面诊）】\n风热感冒（外感风热）倾向。音频仅提供听诊线索，需结合体温、咽痛程度、痰性、全身情况与舌脉等综合评估。"""

	record = {
		"time": int(time.time() * 1000),
		"time_str": datetime.utcnow().isoformat() + "Z",
		"type": "音频",
		"operation": "添加",
		"file": os.path.join("audio", filename),
		"analysis": audio_analysis,
	}
	_append_record(session_timestamp, username, record)
	return {
		"username": username,
		"session_timestamp": session_timestamp,
		"filename": filename,
		"path": save_path,
		"relative_path": relative_path,
		"analysis": audio_analysis,
		"record_logged": True,
	}


@router.post("/upload/pulse", summary="Upload captured diagnosis pulse image/data")
async def upload_pulse(
	session_timestamp: str = Form(..., description="Session timestamp identifier"),
	file: UploadFile = File(...),
	username: str = Depends(get_current_username),
):
	"""Store an uploaded pulse (PPG waveform image or data) file under the user's session pulse directory and return optional analysis text."""
	if not session_timestamp.isdigit():
		raise HTTPException(status_code=400, detail="Invalid session_timestamp")

	base_dir = os.path.join("lightrag", "data", "diagnosis", username, session_timestamp, "pulse")
	try:
		os.makedirs(base_dir, exist_ok=True)
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to ensure pulse directory: {e}")

	orig_name = file.filename or "pulse.png"
	_, ext = os.path.splitext(orig_name)
	if not ext or len(ext) > 10:
		ext = ".png"
	filename = f"{int(time.time() * 1000)}{ext}"
	save_path = os.path.join(base_dir, filename)

	try:
		with open(save_path, "wb") as f:
			f.write(await file.read())
	except Exception as e:
		raise HTTPException(status_code=500, detail=f"Failed to save pulse file: {e}")

	rel_base = os.path.join("lightrag", "data", "diagnosis")
	relative_path = os.path.relpath(save_path, start=rel_base)

	pulse_analysis = """风热感冒·脉搏信号分析诊断\n【脉搏观察要点】\n· 波形起伏较快、峰值略尖，提示气机偏亢与热象相关；\n· 心率倾向稍快，与发热、风热犯表相关；\n· 波谷浅、回落时间缩短，见于热扰津亏时；\n【信号所见初步解读】\n结合波形峰尖、节律偏快等特征，倾向“风热犯表、肺热上扰”。常伴发热、咽痛、咳嗽痰黄、口渴等。\n【综合判断（不代替面诊）】\n风热感冒（外感风热）倾向。仅供参考，需结合体温、咽痛、舌脉等综合评估。"""

	record = {
		"time": int(time.time() * 1000),
		"time_str": datetime.utcnow().isoformat() + "Z",
		"type": "脉搏",
		"operation": "添加",
		"file": os.path.join("pulse", filename),
		"analysis": pulse_analysis,
	}
	_append_record(session_timestamp, username, record)
	return {
		"username": username,
		"session_timestamp": session_timestamp,
		"filename": filename,
		"path": save_path,
		"relative_path": relative_path,
		"analysis": pulse_analysis,
		"record_logged": True,
	}

class SkipRecordIn(BaseModel):
	session_timestamp: str
	modality: str  # image | audio | pulse

@router.post("/record/skip", summary="Log a skip (暂空) operation for a modality")
async def record_skip(body: SkipRecordIn, username: str = Depends(get_current_username)):
	if not body.session_timestamp.isdigit():
		raise HTTPException(status_code=400, detail="Invalid session_timestamp")
	if body.modality not in {"image", "audio", "pulse"}:
		raise HTTPException(status_code=400, detail="Invalid modality")
	label_map = {"image": "图片", "audio": "音频", "pulse": "脉搏"}
	record = {
		"time": int(time.time() * 1000),
		"time_str": datetime.utcnow().isoformat() + "Z",
		"type": label_map[body.modality],
		"operation": "暂空",
		"file": "",
		"analysis": "",
	}
	_append_record(body.session_timestamp, username, record)
	return {"ok": True}


class ChatTextIn(BaseModel):
	session_timestamp: str
	text: str

@router.get("/pulse/demo", summary="Get demo pulse waveform data from fengre_pulse.csv (with synthetic fallback)")
async def pulse_demo(limit: int = 0, downsample: int = 1):
	"""Return pulse demo data (time & amplitude arrays) sourced from fengre_pulse.csv.

	Args:
		limit: Optional maximum number of points to return (after downsampling). 0 = all.
		downsample: Take every Nth sample (>=1).

	Returns: { count, time: [...], amplitude: [...], analysis }
	"""
	if downsample < 1:
		downsample = 1
	time_list = []
	amp_list = []
	if os.path.isfile(PULSE_DEMO_CSV):
		try:
			with open(PULSE_DEMO_CSV, "r", encoding="utf-8") as f:
				reader = csv.DictReader(f)
				idx = 0
				for row in reader:
					if idx % downsample == 0:
						try:
							time_list.append(float(row["time"]))
							amp_list.append(float(row["amplitude"])+30)
						except Exception:
							pass
					if limit and len(time_list) >= limit:
						break
					idx += 1
		except Exception as e:
			raise HTTPException(status_code=500, detail=f"Failed to read pulse CSV: {e}")
	else:
		# Synthetic fallback: 6 seconds of ~1.3Hz pulse with slight variability
		length_sec = 6
		sample_rate = 60  # 60 samples/sec (arbitrary)
		n_points = length_sec * sample_rate
		for i in range(n_points):
			if i % downsample != 0:
				continue
			t = i / sample_rate
			# base pulse ~1.3Hz plus small higher harmonic & noise
			val = (
					0.6 * math.sin(2 * math.pi * 1.5 * t)
					+ 0.25 * math.sin(2 * math.pi * 3.0 * t + 0.4)
					+ 0.1 * math.sin(2 * math.pi * 6.0 * t + 1.2)
			)
			time_list.append(t)
			amp_list.append(val)
			if limit and len(time_list) >= limit:
				break
	pulse_analysis = """风热感冒·脉搏信号分析诊断\n【脉搏观察要点】\n· 波形起伏较快、峰值略尖，提示气机偏亢与热象相关；\n· 心率倾向稍快，与发热、风热犯表相关；\n· 波谷浅、回落时间缩短，见于热扰津亏时；\n【信号所见初步解读】\n结合波形峰尖、节律偏快等特征，倾向“风热犯表、肺热上扰”。常伴发热、咽痛、咳嗽痰黄、口渴等。\n【综合判断（不代替面诊）】\n风热感冒（外感风热）倾向。仅供参考，需结合体温、咽痛、舌脉等综合评估。"""
	return {"count": len(time_list), "time": time_list, "amplitude": amp_list, "analysis": pulse_analysis}

@router.get("/latest_full", summary="Get latest non-text modality records with media content")
async def latest_full(session_timestamp: str, username: str = Depends(get_current_username)):
	"""Return latest.json entries (excluding text already) plus base64 media for 添加 records.

	Response format: { items: [ { type, operation, analysis, file, media_b64?, media_mime? } ] }
	"""
	if not session_timestamp.isdigit():
		raise HTTPException(status_code=400, detail="Invalid session_timestamp")
	base_session_dir = os.path.join("lightrag", "data", "diagnosis", username, session_timestamp)
	latest_path = os.path.join(base_session_dir, "latest.json")
	items = []
	try:
		with open(latest_path, "r", encoding="utf-8") as f:
			arr = json.load(f) or []
	except Exception:
		arr = []
	for r in arr:
		entry = {
			"type": r.get("type"),
			"operation": r.get("operation"),
			"analysis": r.get("analysis"),
			"file": r.get("file"),
		}
		file_rel = r.get("file") or ""
		if r.get("operation") == "添加" and file_rel:
			abs_path = os.path.join(base_session_dir, file_rel)
			try:
				with open(abs_path, "rb") as mf:
					data = mf.read()
				mime,_ = mimetypes.guess_type(abs_path)
				if not mime:
					mime = "application/octet-stream"
				# Normalize webm produced by MediaRecorder for audio (often guessed as video/webm)
				if r.get("type") == "音频" and (mime == "video/webm"):
					mime = "audio/webm"
				entry["media_b64"] = base64.b64encode(data).decode("utf-8")
				entry["media_mime"] = mime
			except Exception:
				pass
		items.append(entry)
	return {"items": items}

@router.post("/chat/text", summary="Submit a user text and get assistant reply with logging")
async def chat_text(body: ChatTextIn, username: str = Depends(get_current_username)):
	if not body.session_timestamp.isdigit():
		raise HTTPException(status_code=400, detail="Invalid session_timestamp")
	user_text = (body.text or "").strip()
	if not user_text:
		raise HTTPException(status_code=400, detail="Empty text")

	# Determine whether we have all three modality states (添加 or 暂空) by inspecting latest.json
	base_session_dir = os.path.join("lightrag", "data", "diagnosis", username, body.session_timestamp)
	latest_path = os.path.join(base_session_dir, "latest.json")
	mod_types = {"图片", "音频", "脉搏"}
	got = set()
	try:
		with open(latest_path, "r", encoding="utf-8") as f:
			arr = json.load(f) or []
		for r in arr:
			if r.get("type") in mod_types and r.get("operation") in {"添加", "暂空"}:
				got.add(r.get("type"))
	except Exception:
		pass
	all_have = mod_types.issubset(got)

	prescription_obj = None
	knowledge_graph_obj = None  # will write to file when large; keep object for potential small use
	if all_have:
		assistant_text = """风热感冒·综合问诊\n【图像观察要点】\n· 面颊潮红、皮肤轻度发热样泛光，提示表热偏盛；\n· 口唇微红、可能伴轻度干燥，符合风热伤津表现；\n· 若包含咽部：咽黏膜充血、红肿（若清晰可见），提示咽炎性改变；\n· 眼结膜轻充血或泪阜偏红（如可见），为上呼吸道热象常见伴随体征。\n【音频观察要点】\n· 咳声偏急、略呈燥响，提示咽喉与上呼吸道热象（风热犯肺）；\n· 咳嗽间歇期呼吸频率略增（若可辨），多与发热及上火相关；\n· 语音或发声轻度嘶哑（如可闻），常见于咽喉充血肿胀时；\n· 咳末少量黏滞音（若可闻），与痰热黏稠有关。\n【脉搏信号观察要点】\n· 波形起伏较快、峰值略尖，提示气机偏亢与热象相关；\n· 心率倾向稍快，与发热、风热犯表相关；\n· 波谷浅、回落时间缩短，见于热扰津亏时。\n【综合判断（不代替面诊）】\n结合面部与咽部热象、急促干响之声与脉象偏数等特征，倾向“风热犯表、肺热上扰”。常伴发热、咽痛、咳嗽痰黄、口渴等表现。\n【参考处理】\n辛凉解表、宣肺清热为主。注意补充水分与休息，饮食清淡，避免辛辣油腻；咽痛明显可温盐水漱口。\n【就医提示】\n若出现高热不退（≥38.5℃）、气促胸闷、持续剧咳、咳脓痰或症状加重，请及时就医并完善检查，遵医嘱用药。\n说明：以上为基于图片、音频与脉搏信号的科普性参考，不替代医生面诊与个体化诊疗。"""
		ana_1 = """根据您的描述（咽痛、发热、怕风、头痛），这初步符合**风热感冒**的特征[1]。
		但为了准确判断，请补充几个关键信息：
		咳嗽吗？
		痰和鼻涕是什么颜色？
		口渴想喝凉水还是热水？
		风热感冒是因风热之邪侵犯肺卫所致，治疗需**辛凉解表，清热解毒**[2]。与风寒感冒用错药会无效甚至加重。
		常用药如**银翘散**，方中**金银花、连翘**为君药，清热解毒[3]；**薄荷**能疏散风热，利咽止痛[4]。
		请先补充信息，以便给您更精准的建议。
		【参考文献】
		[1] 李灿东, 方朝义. 中医诊断学. 中国中医药出版社. 2016.
		[2] 吴鞠通. 温病条辨. 清.
		[3] 高学敏. 中药学. 中国中医药出版社. 2007.
		[4] Wang J, et al. Phytomedicine. 2021 Jul;88:153590."""
		ana_2 = """
		感谢补充。
		**咳黄痰、流黄涕、口干喜凉饮、小便黄**，这些全是典型的热象，结合舌边尖红，明确诊断为**风热犯肺证**[1]。
		核心病机是风热内侵，肺失宣肃，津液受损。热邪灼烧津液，所以痰黄粘、口干；热邪下注，故小便黄。
		治疗上，**银翘散**（出自《温病条辨》）非常对症[2]。它在金银花、连翘、薄荷基础上，还配伍了：
		- **桔梗**：宣肺利咽，祛痰排脓，专治咽痛咳痰。
		- **牛蒡子**：疏散风热，解毒利咽。
		- **芦根**：清热生津，正好针对您口干口渴的症状[3]。
		请务必停用之前的（可能不对症的）感冒药，饮食忌辛辣、油腻，以免助热。
		【参考文献】
		[1] 中华中医药学会. 中医内科常见病诊疗指南. 中国中医药出版社. 2020.
		[2] 吴鞠通. 温病条辨. 清.
		[3] 国家药典委员会. 中华人民共和国药典（一部）. 2020.
		"""
		ana_3 = """
		**治疗方案：**
		1.  **中成药**：首选**银翘解毒片/颗粒**或**桑菊感冒片**（若咳嗽明显）。按说明书服用3天，无效或加重请就诊。
		2.  **食疗方**：
		    - **金银花薄荷茶**：金银花5g、薄荷3g，沸水冲泡代茶饮，清热利咽。
		    - **禁忌**：因其性凉，**脾胃虚寒（易腹泻、怕冷）者不宜长期饮用**[1]。
		**生活建议：**
		-   **饮食**：绝对清淡。宜吃梨、冬瓜。忌羊肉、辣椒、油炸食物。
		-   **休息**：多休息，多喝温水，保持室内通风。
		-   **警惕**：若出现**高热不退（超39℃）、胸闷、呼吸困难**，提示邪气入里，需立即去医院[2]。
		银翘散的现代药理研究证实，其有效成分（如绿原酸、连翘苷）具有显著的**抗病毒、抗炎和解热**作用，能针对性缓解您的症状[3]。
		【参考文献】
		[1] 钟赣生. 中药学. 中国中医药出版社. 2021.
		[2] 王永炎, 晁恩祥. 临床中医内科学. 北京出版社. 2019.
		[3] Liu Y, et al. J Ethnopharmacol. 2021 Oct 28;279:114363.
		"""
		global GLOBAL_COUNT
		if GLOBAL_COUNT == 0:
			assistant_text = ana_1
		elif GLOBAL_COUNT == 1:
			assistant_text = ana_2
		elif GLOBAL_COUNT == 2:
			assistant_text = ana_3
			GLOBAL_COUNT = 0
		GLOBAL_COUNT += 1
		# 构造处方与知识图谱对象
		prescription_obj = {
			"diagnosis": "风热感冒",
			"date": datetime.utcnow().date().isoformat(),
			"herbs": [
				{"name": "银花", "amount": "10g"},
				{"name": "连翘", "amount": "10g"},
				{"name": "薄荷(后下)", "amount": "6g"},
				{"name": "牛蒡子", "amount": "10g"},
				{"name": "荆芥", "amount": "6g"},
				{"name": "淡豆豉", "amount": "10g"},
				{"name": "桔梗", "amount": "6g"},
				{"name": "甘草", "amount": "3g"},
				{"name": "芦根", "amount": "15g"},
				{"name": "薄荷脑(代)", "amount": "适量"}
			],
			"usage": "水煎服，日一剂，早晚分服。发热明显加桑叶、菊花；咽痛重加山豆根、玄参。"
		}
		knowledge_graph_obj = {
			"literature": [
				{"title": "银翘解毒在风热感冒中的应用观察", "source": "中医杂志", "year": "2019"},
				{"title": "辛凉解表法治疗外感风热证的循证概述", "source": "中医药导报", "year": "2021"},
				{"title": "薄荷在上呼吸道感染中的应用与安全性", "source": "中国实验方剂学杂志", "year": "2020"}
			],
			# 可扩展: 添加 nodes / edges 等更大规模图结构
		}
	else:
		assistant_text = f"收到：{user_text}"

	# Load current latest sensor data (图片/音频/脉搏) to embed in text records as snapshot
	current_latest = []
	try:
		latest_path = os.path.join(base_session_dir, "latest.json")
		if os.path.exists(latest_path):
			with open(latest_path, "r", encoding="utf-8") as f:
				current_latest = json.load(f) or []
	except Exception:
		current_latest = []

	# # Log user message (include sensor_data snapshot)
	# user_record = {
	# 	"time": int(time.time() * 1000),
	# 	"time_str": datetime.utcnow().isoformat() + "Z",
	# 	"type": "文字",
	# 	"operation": "添加",
	# 	"file": "",
	# 	"analysis": user_text,
	# 	"sensor_data": current_latest,
	# }
	# _append_record(body.session_timestamp, username, user_record)
	# Log assistant message (same snapshot; latest not changed by text)
	# 如果存在知识图谱对象，写入文件（JSON）并仅在记录里保存文件名
	knowledge_graph_file = None
	if knowledge_graph_obj:
		kg_dir = os.path.join(base_session_dir, "kg")
		try:
			os.makedirs(kg_dir, exist_ok=True)
		except Exception:
			pass
		kg_filename = f"knowledge_graph_{int(time.time()*1000)}.json"
		kg_path = os.path.join(kg_dir, kg_filename)
		try:
			with open(kg_path, "w", encoding="utf-8") as f:
				json.dump(knowledge_graph_obj, f, ensure_ascii=False, indent=2)
			knowledge_graph_file = os.path.join("kg", kg_filename)
		except Exception:
			knowledge_graph_file = None

	assistant_record = {
		"time": int(time.time() * 1000),
		"time_str": datetime.utcnow().isoformat() + "Z",
		"type": "文字",
		"operation": "添加",
		"file": "",
		"question": user_text,
		"analysis": assistant_text,
		"sensor_data": current_latest,
		"prescription": prescription_obj,
		"knowledge_graph_file": knowledge_graph_file,
	}
	_append_record(body.session_timestamp, username, assistant_record)

	# 追加到单独的 chat_texts.json (只存所有文字消息，格式与 records 中文字记录相同)
	chat_texts_path = os.path.join(base_session_dir, "chat_texts.json")
	try:
		chat_list = []
		if os.path.exists(chat_texts_path):
			with open(chat_texts_path, "r", encoding="utf-8") as f:
				chat_list = json.load(f) or []
		# chat_list.append(user_record)
		chat_list.append(assistant_record)
		tmp_ct = chat_texts_path + ".tmp"
		with open(tmp_ct, "w", encoding="utf-8") as f:
			json.dump(chat_list, f, ensure_ascii=False, indent=2)
		os.replace(tmp_ct, chat_texts_path)
	except Exception:
		pass

	return {
		"assistant_text": assistant_text,
		"combined": all_have,
		"prescription": prescription_obj,
		"knowledge_graph_file": knowledge_graph_file,
	}
