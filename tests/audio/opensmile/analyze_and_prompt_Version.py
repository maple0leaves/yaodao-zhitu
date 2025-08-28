import pandas as pd
import argparse

def analyze_speech_features(features_df: pd.DataFrame):
    """
    根据预定义的声学特征阈值，系统性地分析eGeMAPS特征，并生成所有预定义状态的描述。
    
    :param features_df: 从 openSMILE 生成的包含特征的 DataFrame (应只有一行)
    :return: 一个包含分析出的状态描述的列表。
    """
    if features_df.empty:
        return ["错误: 输入的特征数据为空。"]

    # 我们只处理第一行数据
    s = features_df.iloc[0]
    
    # 定义启发式阈值（这些是起点，可以根据基线数据进行调整）
    thresholds = {
        'pitch_low': 15.0,  # F0 semitones, for low pitch
        'pitch_high': 25.0, # for high pitch
        'pitch_std_low': 0.8, # for monotone
        'pitch_std_high': 1.8,# for questioning/agitated
        'loudness_low': 0.15, # for weak/fatigued
        'loudness_high': 0.6, # for excited/tense
        'speech_rate_low': 3.0, # VoicedSegmentsPerSecond, for slow speech
        'speech_rate_high': 5.5,# for fast speech
        'jitter_low': 0.008, # for clear voice
        'jitter_high': 0.015, # for hoarse voice
        'shimmer_low': 0.3,   # for clear voice
        'shimmer_high': 0.6,  # for breathy voice
        'hnr_low': 12.0,      # Harmonics-to-Noise Ratio, for poor quality
        'hnr_high': 20.0,     # for clear voice
        'unvoiced_len_long': 0.4 # MeanUnvoicedSegmentLength, for hesitant speech
    }

    states = []
    
    # --- 类别一：能量/唤醒度 (Energy / Arousal Level) ---
    # 计算综合唤醒度指标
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
    else: # 如果不属于极端情况，则判断是否自信有活力
        if (s.get('loudness_sma3_amean', 0.3) > thresholds['loudness_low']) and \
           (s.get('jitterLocal_sma3nz_amean', 0) < thresholds['jitter_high']):
            states.append("自信/有活力: 声音能量充足，发声稳定，表现出正常的精力水平。")
    
    # --- 类别二：情绪/语调 (Emotional Tone / Intonation) ---
    pitch_std = s.get('F0semitoneFrom27.5Hz_sma3nz_stddevNorm', 1.0)
    pitch_mean = s.get('F0semitoneFrom27.5Hz_sma3nz_amean', 20)

    if pitch_std < thresholds['pitch_std_low']:
        states.append("单调: 语调变化极少，声音听起来非常平坦。")
        if pitch_mean < thresholds['pitch_low'] and low_arousal_score > 0:
            states.append("低落/抑郁倾向: 在单调的基础上，还伴随着低音高和低能量的特征。")
    elif pitch_std > thresholds['pitch_std_high']:
        states.append("不确定/疑问语气: 语调变化非常丰富，可能在表达疑问或不确定感。")
    
    # 判断话语主导感
    if (s.get('loudness_sma3_amean', 0.3) > thresholds['loudness_low']) and \
       (s.get('jitterLocal_sma3nz_amean', 0) < thresholds['jitter_low']):
        states.append("话语主导/控制感: 发声稳定清晰，音量适中，给人以掌控对话的感觉。")

    # --- 类别三：音质/发声健康 (Voice Quality / Vocal Health) ---
    jitter = s.get('jitterLocal_sma3nz_amean', 0)
    shimmer = s.get('shimmerLocaldB_sma3nz_amean', 0)
    hnr = s.get('HNR_sma3_amean', 15)
    
    is_hoarse = jitter > thresholds['jitter_high']
    is_breathy = shimmer > thresholds['shimmer_high']
    
    if is_hoarse or is_breathy:
        hoarse_text = f"频率微扰(Jitter)高({jitter*100:.2f}%)" if is_hoarse else ""
        breathy_text = f"振幅微扰(Shimmer)高({shimmer:.2f}dB)" if is_breathy else ""
        joint_text = "和".join(filter(None, [hoarse_text, breathy_text]))
        states.append(f"沙哑/气声: 声音质量不佳，表现为{joint_text}。")
    elif jitter < thresholds['jitter_low'] and shimmer < thresholds['shimmer_low'] and hnr > thresholds['hnr_high']:
        states.append("声音清晰/健康: 各项音质指标良好，发声纯净且稳定。")

    # --- 类别四：言语流利度与动态 (Speech Fluency & Dynamics) ---
    unvoiced_len = s.get('MeanUnvoicedSegmentLength', 0.2)
    speech_rate = s.get('VoicedSegmentsPerSecond', 4)

    if unvoiced_len > thresholds['unvoiced_len_long'] and speech_rate < thresholds['speech_rate_low']:
        states.append("言语犹豫/思考中: 语速慢，且话语间的停顿时间较长，可能在组织语言。")
    elif speech_rate > thresholds['speech_rate_low'] and unvoiced_len < thresholds['unvoiced_len_long']:
        states.append("表达流利: 语速正常，停顿自然，表达连贯。")

    # --- 最终检查 ---
    if not states:
        states.append("正常范围: 未检测到显著的声学特征偏离，整体状态在正常基线内。")

    # 去重，以防有重复或高度相似的描述
    return list(dict.fromkeys(states))


def generate_llm_prompt(speech_states: list, patient_transcript: str = ""):
    """
    将分析出的语音状态和患者说的话（如果提供）格式化为给大模型的 Prompt。
    
    :param speech_states: 从 analyze_speech_features() 返回的状态列表
    :param patient_transcript: 患者说话的文本内容（可选）
    :return: 一个格式化好的字符串 Prompt
    """
    prompt = "请根据以下信息，作为一名专业的医学或心理咨询助手，分析患者可能的健康状况和情绪状态。\n\n"
    
    if patient_transcript:
        prompt += f"【患者主诉文本】\n“{patient_transcript}”\n\n"
    else:
        prompt += "【患者主诉文本】\n（未提供）\n\n"

    prompt += "【语音的客观声学分析】\n"
    if "错误" in speech_states[0]:
        prompt += f"- {speech_states[0]}\n"
    else:
        prompt += "根据患者的语音信号，客观地分析出以下声学特征表现：\n"
        for state in speech_states:
            prompt += f"- {state}\n"
            
    prompt += "\n【分析任务】\n请结合患者的【主诉文本】和【语音的客观声学分析】，提供一个初步、综合性的评估。请侧重于文本内容与声学特征是否一致（例如，内容积极但声音疲惫），并据此推断患者可能未直接表达出的潜在状态。此评估仅为辅助参考，不能替代专业医生诊断。"
    
    return prompt

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="分析语音特征CSV文件并生成LLM Prompt。")
    parser.add_argument("--input_csv", type=str, default="features.csv", help="输入的特征CSV文件路径 (默认: features.csv)")
    parser.add_argument("--transcript", type=str, default="", help="患者说话的文本内容")
    
    args = parser.parse_args()

    # --- 1. 加载特征文件 ---
    try:
        features_df = pd.read_csv(args.input_csv)
    except FileNotFoundError:
        print(f"错误: 找不到输入文件 {args.input_csv}。请先运行特征提取脚本。")
        exit()

    # --- 2. 分析特征 ---
    print("正在分析特征...")
    analyzed_states = analyze_speech_features(features_df)
    print("分析完成。")
    print("\n--- 分析出的语音状态 ---")
    for s in analyzed_states:
        print(f"- {s}")

    # --- 3. 生成Prompt ---
    final_prompt = generate_llm_prompt(analyzed_states, args.transcript)
    
    print("\n" + "="*50)
    print("--- 为大语言模型生成的 Prompt ---")
    print("="*50)
    print(final_prompt)

    # 将 Prompt 保存到文件
    with open("llm_prompt.txt", "w", encoding='utf-8') as f:
        f.write(final_prompt)
    print(f"\nPrompt 已保存到 llm_prompt.txt")