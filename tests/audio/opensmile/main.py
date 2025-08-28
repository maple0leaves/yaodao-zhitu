import opensmile
import soundfile as sf
import numpy as np
import librosa
import pandas as pd
import argparse

# --- Part 1: Feature Extraction (from demo.py) ---

def extract_features(audio_path, target_sr=16000):
    """
    一个健壮的函数，用于从任何WAV文件中提取eGeMAPS特征。
    它会自动处理采样率和通道转换。

    :param audio_path: 音频文件路径
    :param target_sr: 目标采样率，默认为 16000
    :return: 一个包含特征的 pandas.DataFrame，如果出错则返回 None
    """
    print(f"--- 步骤 1: 开始处理音频文件: {audio_path} ---")
    # 1. 使用 librosa 加载音频，它能更好地处理多种格式
    try:
        x, sr = librosa.load(audio_path, sr=None, mono=False)
    except Exception as e:
        print(f"错误：无法加载音频文件 {audio_path}。原因: {e}")
        return None

    # 2. 检查并转换通道为单声道
    if x.ndim > 1 and x.shape[0] > 1:
        print(f"检测到多通道音频 ({x.shape[0]} channels)，正在转换为单声道...")
        x = np.mean(x, axis=0)

    # 3. 检查并重采样至目标采样率
    if sr != target_sr:
        print(f"原始采样率为 {sr}Hz，正在重采样至 {target_sr}Hz...")
        x = librosa.resample(y=x, orig_sr=sr, target_sr=target_sr)
        sr = target_sr # 更新采样率变量

    # 4. 初始化 openSMILE
    smile = opensmile.Smile(
        feature_set=opensmile.FeatureSet.eGeMAPSv02,
        feature_level=opensmile.FeatureLevel.Functionals,
        verbose=False
    )

    # 5. 提取特征
    print("正在提取声学特征...")
    df = smile.process_signal(x, sr)
    print("特征提取完成。")
    
    return df

# --- Part 2: Analysis and Prompt Generation (from analyze_and_prompt_Version.py) ---

def analyze_speech_features(features_df: pd.DataFrame):
    """
    根据预定义的声学特征阈值，系统性地分析eGeMAPS特征，并生成所有预定义状态的描述。
    
    :param features_df: 从 openSMILE 生成的包含特征的 DataFrame (应只有一行)
    :return: 一个包含分析出的状态描述的列表。
    """
    print("\n--- 步骤 2: 开始分析声学特征 ---")
    if features_df is None or features_df.empty:
        return ["错误: 输入的特征数据为空。"]

    s = features_df.iloc[0]
    
    # 定义启发式阈值
    thresholds = {
        'pitch_low': 15.0, 'pitch_high': 25.0, 'pitch_std_low': 0.8, 'pitch_std_high': 1.8,
        'loudness_low': 0.15, 'loudness_high': 0.6, 'speech_rate_low': 3.0, 'speech_rate_high': 5.5,
        'jitter_low': 0.008, 'jitter_high': 0.015, 'shimmer_low': 0.3, 'shimmer_high': 0.6,
        'hnr_low': 12.0, 'hnr_high': 20.0, 'unvoiced_len_long': 0.4
    }

    states = []
    
    # 能量/唤醒度
    low_arousal_score = (s.get('loudness_sma3_amean', 0.3) < thresholds['loudness_low']) + \
                        (s.get('VoicedSegmentsPerSecond', 4) < thresholds['speech_rate_low'])
    high_arousal_score = (s.get('loudness_sma3_amean', 0.3) > thresholds['loudness_high']) + \
                         (s.get('VoicedSegmentsPerSecond', 4) > thresholds['speech_rate_high'])

    if low_arousal_score >= 2:
        states.append("疲惫/音质差: 整体表现为低能量，语速慢且音量小。")
    elif s.get('loudness_sma3_amean', 0.3) < thresholds['loudness_low'] and s.get('HNR_sma3_amean', 15) < thresholds['hnr_low']:
        states.append("虚弱/气息不足: 声音能量弱，且谐波噪声比低，表明发声可能费力或气息不稳。")
    elif high_arousal_score >= 2 and s.get('F0semitoneFrom27.5Hz_sma3nz_amean', 20) > thresholds['pitch_high']:
        states.append("紧张/亢奋: 语速、音量和音高均显著偏高，表现出高唤醒状态。")
    else:
        if (s.get('loudness_sma3_amean', 0.3) > thresholds['loudness_low']) and \
           (s.get('jitterLocal_sma3nz_amean', 0) < thresholds['jitter_high']):
            states.append("自信/有活力: 声音能量充足，发声稳定，表现出正常的精力水平。")
    
    # 情绪/语调
    pitch_std = s.get('F0semitoneFrom27.5Hz_sma3nz_stddevNorm', 1.0)
    if pitch_std < thresholds['pitch_std_low']:
        states.append("单调: 语调变化极少，声音听起来非常平坦。")
        if s.get('F0semitoneFrom27.5Hz_sma3nz_amean', 20) < thresholds['pitch_low'] and low_arousal_score > 0:
            states.append("低落/抑郁倾向: 在单调的基础上，还伴随着低音高和低能量的特征。")
    elif pitch_std > thresholds['pitch_std_high']:
        states.append("不确定/疑问语气: 语调变化非常丰富，可能在表达疑问或不确定感。")
    
    # 音质/发声健康
    jitter = s.get('jitterLocal_sma3nz_amean', 0)
    shimmer = s.get('shimmerLocaldB_sma3nz_amean', 0)
    is_hoarse = jitter > thresholds['jitter_high']
    is_breathy = shimmer > thresholds['shimmer_high']
    if is_hoarse or is_breathy:
        hoarse_text = f"频率微扰(Jitter)高({jitter*100:.2f}%)" if is_hoarse else ""
        breathy_text = f"振幅微扰(Shimmer)高({shimmer:.2f}dB)" if is_breathy else ""
        joint_text = "和".join(filter(None, [hoarse_text, breathy_text]))
        states.append(f"沙哑/气声: 声音质量不佳，表现为{joint_text}。")
    elif jitter < thresholds['jitter_low'] and s.get('shimmerLocaldB_sma3nz_amean', 0) < thresholds['shimmer_low'] and s.get('HNR_sma3_amean', 15) > thresholds['hnr_high']:
        states.append("声音清晰/健康: 各项音质指标良好，发声纯净且稳定。")

    # 言语流利度
    if s.get('MeanUnvoicedSegmentLength', 0.2) > thresholds['unvoiced_len_long'] and s.get('VoicedSegmentsPerSecond', 4) < thresholds['speech_rate_low']:
        states.append("言语犹豫/思考中: 语速慢，且话语间的停顿时间较长，可能在组织语言。")
    
    if not states:
        states.append("正常范围: 未检测到显著的声学特征偏离，整体状态在正常基线内。")

    print("特征分析完成。")
    print("\n--- 分析出的语音状态 ---")
    for s in list(dict.fromkeys(states)):
        print(f"- {s}")
        
    return list(dict.fromkeys(states))

def generate_llm_prompt(speech_states: list, patient_transcript: str = ""):
    """
    将分析出的语音状态和患者说的话（如果提供）格式化为给大模型的 Prompt。
    
    :param speech_states: 从 analyze_speech_features() 返回的状态列表
    :param patient_transcript: 患者说话的文本内容（可选）
    :return: 一个格式化好的字符串 Prompt
    """
    print("\n--- 步骤 3: 生成大语言模型 Prompt ---")
    prompt = "请根据以下信息，作为一名专业的医学或心理咨询助手，分析患者可能的健康状况和情绪状态。\n\n"
    
    prompt += f"【患者主诉文本】\n“{patient_transcript}”\n\n" if patient_transcript else "【患者主诉文本】\n（未提供）\n\n"

    prompt += "【语音的客观声学分析】\n"
    if "错误" in speech_states[0]:
        prompt += f"- {speech_states[0]}\n"
    else:
        prompt += "根据患者的语音信号，客观地分析出以下声学特征表现：\n"
        for state in speech_states:
            prompt += f"- {state}\n"
            
    prompt += "\n【分析任务】\n请结合患者的【主诉文本】和【语音的客观声学分析】，提供一个初步、综合性的评估。请侧重于文本内容与声学特征是否一致（例如，内容积极但声音疲惫），并据此推断患者可能未直接表达出的潜在状态。此评估仅为辅助参考，不能替代专业医生诊断。"
    
    print("Prompt 生成完毕。")
    return prompt

# --- Main Execution Block ---

if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="处理一个WAV音频文件，提取声学特征，进行分析，并生成一个用于大语言模型的Prompt。",
        formatter_class=argparse.RawTextHelpFormatter
    )
    parser.add_argument(
        "--input_wav", 
        type=str,
        default="demo.wav",
        help="输入的WAV音频文件路径。\n例如: --input_wav my_audio.wav"
    )
    parser.add_argument(
        "--transcript", 
        type=str, 
        default="", 
        help="可选的、与音频内容对应的文本转录。\n例如: --transcript \"我感觉很好\""
    )
    parser.add_argument(
        "--output_prompt", 
        type=str, 
        default="result.txt", 
        help="输出的LLM Prompt文件名。\n(默认: llm_prompt.txt)"
    )
    
    args = parser.parse_args()

    # --- 流程 1: 提取特征 ---
    features_df = extract_features(args.input_wav)

    if features_df is not None:
        # --- 流程 2: 分析特征 ---
        analyzed_states = analyze_speech_features(features_df)

        # --- 流程 3: 生成 Prompt ---
        final_prompt = generate_llm_prompt(analyzed_states, args.transcript)
        
        # --- 流程 4: 保存 Prompt 到文件 ---
        try:
            with open(args.output_prompt, "w", encoding='utf-8') as f:
                f.write(final_prompt)
            print(f"\n处理成功！最终的 Prompt 已保存到: {args.output_prompt}")
            
            print("\n" + "="*50)
            print(f"--- {args.output_prompt} 内容预览 ---")
            print("="*50)
            print(final_prompt)

        except IOError as e:
            print(f"\n错误：无法将 Prompt 写入文件 {args.output_prompt}。原因: {e}")
    else:
        print(f"\n处理失败，由于在特征提取阶段发生错误，无法继续。")
