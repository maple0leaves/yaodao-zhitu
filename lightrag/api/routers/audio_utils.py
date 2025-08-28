# filepath: /home/xzavier/桌面/lightRAG/LightRAG/lightrag/api/routers/audio_utils.py
"""
Audio analysis helpers for olfaction (闻诊):
- Feature extraction using openSMILE eGeMAPS when available
- Heuristic analysis to derive speech states
- Prompt generation for LLM combining text and acoustic analysis

This module is self-contained and optional. If dependencies are missing,
functions will degrade gracefully.
"""
from __future__ import annotations

from typing import List, Optional
import os

# Optional heavy deps
try:
    import opensmile  # type: ignore
except Exception:  # pragma: no cover - optional
    opensmile = None  # type: ignore

try:
    import librosa  # type: ignore
except Exception:  # pragma: no cover - optional
    librosa = None  # type: ignore

try:
    import numpy as np  # type: ignore
except Exception:  # pragma: no cover - optional
    np = None  # type: ignore

try:
    import pandas as pd  # type: ignore
except Exception:  # pragma: no cover - optional
    pd = None  # type: ignore


def extract_features(audio_path: str, target_sr: int = 16000):
    """Extract eGeMAPS features with openSMILE if available.
    Returns a pandas.DataFrame with one row, or None on failure.
    """
    if opensmile is None or librosa is None or pd is None:
        return None
    try:
        x, sr = librosa.load(audio_path, sr=None, mono=False)
        # Mono conversion
        if getattr(x, "ndim", 1) > 1:
            x = x.mean(axis=0)
        if sr != target_sr:
            x = librosa.resample(y=x, orig_sr=sr, target_sr=target_sr)
            sr = target_sr
        smile = opensmile.Smile(
            feature_set=opensmile.FeatureSet.eGeMAPSv02,
            feature_level=opensmile.FeatureLevel.Functionals,
            verbose=False,
        )
        df = smile.process_signal(x, sr)
        return df
    except Exception:
        return None


def analyze_speech_features(features_df) -> List[str]:
    """Heuristic analysis copied and adapted from tests/audio/opensmile/main.py.
    Returns a list of speech state descriptions.
    """
    if features_df is None:
        return ["未能提取到声学特征（缺少依赖或提取失败）。"]

    try:
        s = features_df.iloc[0]
    except Exception:
        return ["声学特征数据无效。"]

    thresholds = {
        "pitch_low": 15.0,
        "pitch_high": 25.0,
        "pitch_std_low": 0.8,
        "pitch_std_high": 1.8,
        "loudness_low": 0.15,
        "loudness_high": 0.6,
        "speech_rate_low": 3.0,
        "speech_rate_high": 5.5,
        "jitter_low": 0.008,
        "jitter_high": 0.015,
        "shimmer_low": 0.3,
        "shimmer_high": 0.6,
        "hnr_low": 12.0,
        "hnr_high": 20.0,
        "unvoiced_len_long": 0.4,
    }

    states: List[str] = []

    low_arousal_score = (s.get("loudness_sma3_amean", 0.3) < thresholds["loudness_low"]) + (
        s.get("VoicedSegmentsPerSecond", 4) < thresholds["speech_rate_low"]
    )
    high_arousal_score = (s.get("loudness_sma3_amean", 0.3) > thresholds["loudness_high"]) + (
        s.get("VoicedSegmentsPerSecond", 4) > thresholds["speech_rate_high"]
    )

    if low_arousal_score >= 2:
        states.append("疲惫/音质差: 整体表现为低能量，语速慢且音量小。")
    elif s.get("loudness_sma3_amean", 0.3) < thresholds["loudness_low"] and s.get("HNR_sma3_amean", 15) < thresholds["hnr_low"]:
        states.append("虚弱/气息不足: 声音能量弱，且谐波噪声比低，表明发声可能费力或气息不稳。")
    elif high_arousal_score >= 2 and s.get("F0semitoneFrom27.5Hz_sma3nz_amean", 20) > thresholds["pitch_high"]:
        states.append("紧张/亢奋: 语速、音量和音高均显著偏高，表现出高唤醒状态。")
    else:
        if (s.get("loudness_sma3_amean", 0.3) > thresholds["loudness_low"]) and (
            s.get("jitterLocal_sma3nz_amean", 0) < thresholds["jitter_high"]
        ):
            states.append("自信/有活力: 声音能量充足，发声稳定，表现出正常的精力水平。")

    pitch_std = s.get("F0semitoneFrom27.5Hz_sma3nz_stddevNorm", 1.0)
    if pitch_std < thresholds["pitch_std_low"]:
        states.append("单调: 语调变化极少，声音听起来非常平坦。")
        if s.get("F0semitoneFrom27.5Hz_sma3nz_amean", 20) < thresholds["pitch_low"] and low_arousal_score > 0:
            states.append("低落/抑郁倾向: 在单调的基础上，还伴随着低音高和低能量的特征。")
    elif pitch_std > thresholds["pitch_std_high"]:
        states.append("不确定/疑问语气: 语调变化非常丰富，可能在表达疑问或不确定感。")

    jitter = s.get("jitterLocal_sma3nz_amean", 0)
    shimmer = s.get("shimmerLocaldB_sma3nz_amean", 0)
    is_hoarse = jitter > thresholds["jitter_high"]
    is_breathy = shimmer > thresholds["shimmer_high"]
    if is_hoarse or is_breathy:
        hoarse_text = f"频率微扰(Jitter)高({jitter*100:.2f}%)" if is_hoarse else ""
        breathy_text = f"振幅微扰(Shimmer)高({shimmer:.2f}dB)" if is_breathy else ""
        joint_text = "和".join([t for t in [hoarse_text, breathy_text] if t])
        states.append(f"沙哑/气声: 声音质量不佳，表现为{joint_text}。")
    elif jitter < thresholds["jitter_low"] and s.get("shimmerLocaldB_sma3nz_amean", 0) < thresholds["shimmer_low"] and s.get("HNR_sma3_amean", 15) > thresholds["hnr_high"]:
        states.append("声音清晰/健康: 各项音质指标良好，发声纯净且稳定。")

    if s.get("MeanUnvoicedSegmentLength", 0.2) > thresholds["unvoiced_len_long"] and s.get("VoicedSegmentsPerSecond", 4) < thresholds["speech_rate_low"]:
        states.append("言语犹豫/思考中: 语速慢，且话语间的停顿时间较长，可能在组织语言。")

    if not states:
        states.append("正常范围: 未检测到显著的声学特征偏离，整体状态在正常基线内。")

    # deduplicate while preserving order
    seen = set()
    ordered: List[str] = []
    for st in states:
        if st not in seen:
            seen.add(st)
            ordered.append(st)
    return ordered


def generate_llm_prompt(speech_states: List[str], patient_transcript: str = "") -> str:
    """Compose an LLM prompt combining transcript and acoustic analysis."""
    prompt = (
        "请根据以下信息，作为一名专业的医学或心理咨询助手，分析患者可能的健康状况和情绪状态。\n\n"
    )
    prompt += (
        f"【患者主诉文本】\n“{patient_transcript}”\n\n" if patient_transcript else "【患者主诉文本】\n（未提供）\n\n"
    )
    prompt += "【语音的客观声学分析】\n"
    if not speech_states:
        prompt += "- （未能分析语音特征）\n"
    else:
        prompt += "根据患者的语音信号，客观地分析出以下声学特征表现：\n"
        for state in speech_states:
            prompt += f"- {state}\n"
    prompt += (
        "\n【分析任务】\n请结合患者的【主诉文本】和【语音的客观声学分析】，提供一个初步、综合性的评估。"
        "请侧重于文本内容与声学特征是否一致，并据此推断潜在状态。此评估仅为辅助参考，不能替代专业医生诊断。"
    )
    return prompt
