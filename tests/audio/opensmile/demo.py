import opensmile
import soundfile as sf
import numpy as np
import librosa  # 引入 librosa 用于重采样
import argparse # 引入 argparse 用于处理命令行参数

def extract_features(audio_path, target_sr=16000):
    """
    一个健壮的函数，用于从任何WAV文件中提取eGeMAPS特征。
    它会自动处理采样率和通道转换。

    :param audio_path: 音频文件路径
    :param target_sr: 目标采样率，默认为 16000
    :return: 一个包含特征的 pandas.DataFrame
    """
    # 1. 使用 librosa 加载音频，它能更好地处理多种格式
    # sr=None 保证以原始采样率加载
    try:
        x, sr = librosa.load(audio_path, sr=None, mono=False)
    except Exception as e:
        print(f"错误：无法加载音频文件 {audio_path}。原因: {e}")
        return None

    # 2. 检查并转换通道为单声道
    if x.ndim > 1 and x.shape[0] > 1:
        # 如果是多通道，转为单声道（取平均值）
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
        verbose=False # 在函数中可以关闭详细输出
    )

    # 5. 提取特征
    print("正在提取特征...")
    df = smile.process_signal(x, sr)
    print("特征提取完成。")
    
    return df

if __name__ == "__main__":
    # --- 使用 argparse 使脚本更专业 ---
    parser = argparse.ArgumentParser(description="从音频文件中提取 eGeMAPS v02 特征。")
    parser.add_argument("--input_file", type=str, default="/home/te/huawei_AI/audio/opensmile/demo.wav",help="输入的音频文件路径 (例如: demo.wav)")
    parser.add_argument("--output_csv", type=str, default="features.csv", help="输出的 CSV 文件名 (默认: features.csv)")
    
    args = parser.parse_args()

    # --- 调用主函数 ---
    features_df = extract_features(args.input_file)

    if features_df is not None:
        # --- 保存并打印结果 ---
        features_df.to_csv(args.output_csv)
        print(f"\n特征已成功保存到 {args.output_csv}")
        
        print("\n前10个特征列名:")
        print(features_df.columns[:10])
        
        print("\n提取的特征值 (第一行):")
        # 使用 to_string() 获得更好的打印格式
        print(features_df.iloc[0].to_string())
