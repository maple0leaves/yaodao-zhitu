import numpy as np
import matplotlib.pyplot as plt
import pandas as pd
from matplotlib import rcParams
import matplotlib.font_manager as fm

# ====== 字体设置（保持不变） ======
candidates = [
    "Noto Sans CJK JP",
    "Noto Serif CJK JP",
    "AR PL UMing CN",
    "AR PL UKai CN",
    "Droid Sans Fallback"
]

available = set(f.name for f in fm.fontManager.ttflist)
chosen = next((f for f in candidates if f in available), None)

if chosen is None:
    raise RuntimeError("未找到可用中文字体，请安装 fonts-noto-cjk 或放置本地 TTF 后用 FontProperties 指定。")

rcParams["font.sans-serif"] = [chosen]
rcParams["axes.unicode_minus"] = False

# ====== 读取之前保存的 CSV 文件 ======
df = pd.read_csv("fengre_pulse.csv")

# ====== 提取时间和幅度数据 ======
t = df["time"]
pulse_signal = df["amplitude"]

# ====== 绘制脉象图 ======
plt.figure(figsize=(12, 4))
plt.plot(t, pulse_signal, color="red", linewidth=1.2)
plt.xlabel("时间 (s)")
plt.ylabel("脉搏强度 (a.u.)")
plt.title("脉象图")
plt.legend()
plt.grid(True, linestyle="--", alpha=0.6)
plt.savefig("pulse.png", dpi=300, bbox_inches="tight")
plt.show()
