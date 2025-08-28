#!/bin/bash

echo "========================================"
echo "           药道智图启动脚本"
echo "========================================"
echo

# 检查Python环境
if ! command -v python3 &> /dev/null; then
    echo "错误：未找到Python环境，请先安装Python 3.10+"
    exit 1
fi

# 检查虚拟环境
if [ ! -d "venv" ]; then
    echo "创建虚拟环境..."
    python3 -m venv venv
fi

# 激活虚拟环境
echo "激活虚拟环境..."
source venv/bin/activate

# 安装依赖包
echo "安装依赖包..."
pip install -r requirements.txt

# 启动系统
echo "启动药道智图系统..."
python app.py
