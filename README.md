<div align="center">

# 🌿 药道智图 (YaoDao ZhiTu): 中医四诊智能化诊断系统

<div align="center">
  <div style="width: 100%; height: 2px; margin: 20px 0; background: linear-gradient(90deg, transparent, #ff8c00, transparent);"></div>
</div>

<div align="center">
  <div style="background: linear-gradient(135deg, #ff8c00 0%, #ff6b35 100%); border-radius: 15px; padding: 25px; text-align: center;">
    <p>
      <a href='https://github.com/your-username/yaodao-zhitu'><img src='https://img.shields.io/badge/🔥项目-主页-ff8c00?style=for-the-badge&logo=github&logoColor=white&labelColor=1a1a2e'></a>
      <a href='https://arxiv.org/abs/2410.05779'><img src='https://img.shields.io/badge/📄基于-LightRAG-ff6b35?style=for-the-badge&logo=arxiv&logoColor=white&labelColor=1a1a2e'></a>
      <a href="https://github.com/your-username/yaodao-zhitu/stargazers"><img src='https://img.shields.io/github/stars/your-username/yaodao-zhitu?color=ff8c00&style=for-the-badge&logo=star&logoColor=white&labelColor=1a1a2e' /></a>
    </p>
    <p>
      <img src="https://img.shields.io/badge/🐍Python-3.10-4ecdc4?style=for-the-badge&logo=python&logoColor=white&labelColor=1a1a2e">
      <img src="https://img.shields.io/badge/🌿中医药-智能检索-ff8c00?style=for-the-badge&logo=leaf&logoColor=white&labelColor=1a1a2e">
    </p>
    <p>
      <img src="https://img.shields.io/badge/💊方剂-配伍-ff6b35?style=for-the-badge&logo=pill&logoColor=white&labelColor=1a1a2e">
      <img src="https://img.shields.io/badge/🔬知识图谱-构建-ff8c00?style=for-the-badge&logo=graph&logoColor=white&labelColor=1a1a2e">
    </p>
  </div>
</div>

<div align="center" style="margin: 30px 0;">
  <img src="https://user-images.githubusercontent.com/74038190/212284100-561aa473-3905-4a80-b561-0d28506553ee.gif" width="800">
</div>

---

## 🌟 项目简介

**药道智图**是一个基于LightRAG技术的中医四诊智能化诊断系统，融合传统中医"望闻问切"四诊理论与现代人工智能技术。系统通过"云望"、"气闻"、"脉问"、"神切"四个核心模块，实现中医诊断的智能化、标准化和精准化。

### 🎯 核心特性

- **👁️ 云望模块**: 基于计算机视觉的望诊系统，智能分析舌象、面色等视觉信息
- **👂 气闻模块**: 音频分析闻诊系统，识别语音、呼吸音等听觉特征
- **💬 脉问模块**: 智能对话问诊系统，实现个性化症状采集和病史询问
- **🫀 神切模块**: 脉诊触诊系统，通过传感器采集脉搏信号进行智能分析
- **🧠 四诊融合**: 基于知识图谱的四诊信息综合分析与辨证论治
- **🚀 高性能**: 基于LightRAG的高效检索算法和智能推理引擎

---

## 🎨 界面展示

### 知识图谱可视化

<div align="center">
  <img src="./docs/knowledge_graph.png" width="600" alt="中医药知识图谱可视化">
</div>

### 智能问答界面

<div align="center">
  <img src="./docs/qa_interface.png" width="600" alt="智能问答界面">
</div>

---

## 🏗️ 系统架构


### 四诊流程概览

```
患者就诊 → 四诊信息采集 → 智能分析处理 → 四诊融合 → 综合辨证 → 诊断报告
    ↓              ↓              ↓           ↓         ↓         ↓
┌─────────┐    ┌─────────┐    ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐
│  云望   │    │  气闻   │    │  脉问   │ │  神切   │ │四诊融合│ │诊断输出│
│ 模块    │    │  模块   │    │  模块   │ │  模块   │ │ 系统   │ │ 系统   │
└─────────┘    └─────────┘    └─────────┘ └─────────┘ └─────────┘ └─────────┘
    ↓              ↓              ↓           ↓         ↓         ↓
视觉信息采集    音频信息采集    对话信息采集   脉诊信息采集   信息整合   辨证论治
舌象、面色     语音、呼吸音    症状、病史    脉搏信号     多模态融合  证候确定
```

### 核心模块

#### 1. 👁️ 云望模块 - 视觉望诊系统
- **图像采集**: 高清摄像头获取面部和舌象图像
- **特征提取**: 目标检测、图像分割、医学图像分析
- **智能识别**: 舌质颜色、苔色厚度、面部气色、皮肤斑疹等
- **知识推理**: 基于视觉特征的中医证候判断

#### 2. 👂 气闻模块 - 听觉嗅觉闻诊系统
- **音频采集**: 高灵敏度麦克风获取语音、呼吸音等
- **信号处理**: 自动语音识别、音频特征提取、病症音分类
- **特征分析**: 语声特征、咳嗽声特征、呼吸音特征等
- **智能诊断**: 基于音频特征的中医证候分析

#### 3. 💬 脉问模块 - 智能对话问诊系统
- **智能对话**: 基于中医十问纲要的个性化问诊
- **文本处理**: 医学语言理解、实体识别、症状标准化
- **动态调整**: 根据已获信息自适应调整后续提问
- **症状提取**: 结构化的主诉和症状列表生成

#### 4. 🫀 神切模块 - 脉诊触诊系统
- **信号采集**: 电子脉搏传感器采集桡动脉搏动信号
- **信号处理**: 数字滤波、特征提取、脉象参数计算
- **脉象识别**: 深度学习模型自动判别脉象类型
- **智能分析**: 基于脉象的中医证候和病机分析

#### 5. 🧠 四诊融合系统
- **信息整合**: 四诊信息的统一处理和融合分析
- **知识图谱**: 基于LightRAG的中医知识检索与推理
- **综合辨证**: 多模态信息的综合辨证论治
- **诊断报告**: 图文结合的综合诊断结果输出

---

## 🚀 快速开始

### 环境要求

- Python 3.10+
- 8GB+ RAM (推荐16GB)
- 支持CUDA的GPU (可选，用于加速)

### 安装步骤

#### 1. 克隆项目

```bash
git clone https://github.com/your-username/yaodao-zhitu.git
cd yaodao-zhitu
```

#### 2. 安装依赖

```bash
# 创建虚拟环境
python -m venv venv
source venv/bin/activate  # Linux/Mac
# 或
venv\Scripts\activate  # Windows

# 安装依赖
pip install -r requirements.txt
```

#### 3. 配置环境

```bash
# 复制环境配置文件
cp env.example .env

# 编辑配置文件，设置API密钥等
vim .env
```

#### 4. 启动服务

```bash
# 启动Web服务
python app.py

# 或使用Docker
docker-compose up -d
```

---

## 🔧 配置说明

### 环境变量配置

```bash
# OpenAI API配置
OPENAI_API_KEY=your_openai_api_key
OPENAI_BASE_URL=https://api.openai.com/v1

# 向量数据库配置
VECTOR_DB_TYPE=faiss  # 可选: faiss, qdrant, milvus
VECTOR_DB_PATH=./vector_db

# 知识图谱数据库配置
GRAPH_DB_TYPE=neo4j   # 可选: neo4j, networkx
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=password

# 中医药专业配置
TCM_ENTITY_TYPES=herb,effect,syndrome,prescription
TCM_LANGUAGE=zh-CN
```

### 模型配置

```python
# 配置LLM模型
yaodao.configure_llm(
    model_name="",
    temperature=0.1,
    max_tokens=2000
)

# 配置嵌入模型
yaodao.configure_embedding(
    model_name="text-embedding-3-large",
    dimension=3072
)
```

---



## 🚀 部署指南

### Docker部署

```bash
# 使用Docker Compose
docker-compose up -d

# 或使用Docker
docker build -t yaodao-zhitu .
docker run -p 8000:8000 yaodao-zhitu
```

### 生产环境部署

```bash
# 使用Gunicorn
gunicorn -w 4 -k uvicorn.workers.UvicornWorker app:app

# 使用Nginx反向代理
# 配置nginx.conf
```

### 云服务部署

- **阿里云**: 支持ECS、容器服务等
- **腾讯云**: 支持CVM、容器服务等
- **AWS**: 支持EC2、ECS等
- **Azure**: 支持虚拟机、容器实例等

---

## 🔍 API接口

### RESTful API

```bash
# 查询接口
POST /api/v1/query
{
    "question": "人参有什么功效？",
    "context": "脾虚证",
    "max_tokens": 1000
}

# 知识图谱接口
GET /api/v1/graph/herb/{herb_name}
GET /api/v1/graph/prescription/{prescription_name}

# 文档管理接口
POST /api/v1/documents/upload
DELETE /api/v1/documents/{doc_id}
```

### WebSocket接口

```python
# 实时问答
import websocket

ws = websocket.create_connection("ws://localhost:8000/ws/chat")
ws.send(json.dumps({
    "question": "人参有什么功效？",
    "session_id": "user123"
}))

response = ws.recv()
print(json.loads(response))
```

---

```bash
# 运行单元测试
python -m pytest tests/

# 运行性能测试
python tests/performance_test.py

# 运行集成测试
python tests/integration_test.py
```

---

## 🤝 贡献指南

我们欢迎所有形式的贡献！

### 贡献方式

1. **提交Issue**: 报告bug或提出新功能建议
2. **提交PR**: 修复bug或添加新功能
3. **完善文档**: 改进README、API文档等
4. **分享经验**: 在讨论区分享使用经验

### 开发环境设置

```bash
# 克隆项目
git clone https://github.com/your-username/yaodao-zhitu.git
cd yaodao-zhitu

# 创建开发分支
git checkout -b feature/your-feature

# 安装开发依赖
pip install -r requirements-dev.txt

# 运行代码检查
flake8 yaodao_zhitu/
black yaodao_zhitu/
```

### 代码规范

- 遵循PEP 8 Python代码规范
- 使用类型注解
- 编写单元测试
- 更新相关文档

---

## 📚 相关资源

### 学术论文

- [LightRAG: Simple and Fast Retrieval-Augmented Generation](https://arxiv.org/abs/2410.05779)
- [中医药知识图谱构建方法研究](https://example.com/paper1)
- [基于深度学习的中药功效预测](https://example.com/paper2)

### 开源项目

- [LightRAG](https://github.com/HKUDS/LightRAG) - 基础RAG框架
- [RAG-Anything](https://github.com/HKUDS/RAG-Anything) - 多模态RAG系统
- [Neo4j](https://neo4j.com/) - 图数据库
- [Faiss](https://github.com/facebookresearch/faiss) - 向量检索库

### 学习资源

- [中医药基础理论](https://example.com/tcm-basics)
- [知识图谱技术](https://example.com/kg-tech)
- [检索增强生成](https://example.com/rag-intro)

---

## 📄 许可证

本项目采用 [MIT License](LICENSE) 许可证。

---

## 🙏 致谢

感谢以下开源项目和社区的支持：

- [LightRAG](https://github.com/HKUDS/LightRAG) - 提供强大的RAG基础框架
- [中医药学术界](https://example.com) - 提供专业的中医药知识
- [开源社区](https://github.com) - 提供丰富的开源工具和库

---

## 📞 联系我们

- **项目主页**: [https://github.com/your-username/yaodao-zhitu](https://github.com/your-username/yaodao-zhitu)
- **问题反馈**: [Issues](https://github.com/your-username/yaodao-zhitu/issues)
- **讨论交流**: [Discussions](https://github.com/your-username/yaodao-zhitu/discussions)

---

<div align="center" style="background: linear-gradient(135deg, #ff8c00 0%, #ff6b35 100%); border-radius: 15px; padding: 30px; margin: 30px 0;">
  <div>
    <img src="https://user-images.githubusercontent.com/74038190/212284100-561aa473-3905-4a80-b561-0d28506553ee.gif" width="500">
  </div>
  <div style="margin-top: 20px;">
    <a href="https://github.com/your-username/yaodao-zhitu" style="text-decoration: none;">
      <img src="https://img.shields.io/badge/⭐%20Star%20us%20on%20GitHub-1a1a2e?style=for-the-badge&logo=github&logoColor=white">
    </a>
    <a href="https://github.com/your-username/yaodao-zhitu/issues" style="text-decoration: none;">
      <img src="https://img.shields.io/badge/🐛%20Report%20Issues-ff6b35?style=for-the-badge&logo=github&logoColor=white">
    </a>
    <a href="https://github.com/your-username/yaodao-zhitu/discussions" style="text-decoration: none;">
      <img src="https://img.shields.io/badge/💬%20Discussions-ff8c00?style=for-the-badge&logo=github&logoColor=white">
    </a>
  </div>
</div>

<div align="center">
  <div style="width: 100%; max-width: 600px; margin: 20px auto; padding: 20px; background: linear-gradient(135deg, rgba(255, 140, 0, 0.1) 0%, rgba(255, 107, 53, 0.05) 100%); border-radius: 15px; border: 1px solid rgba(255, 140, 0, 0.2);">
    <div style="display: flex; justify-content: center; align-items: center; gap: 15px;">
      <span style="font-size: 24px;">🌿</span>
      <span style="color: #ff8c00; font-size: 18px;">传承千年中医四诊智慧，构建现代智能诊断系统！</span>
      <span style="font-size: 24px;">🌿</span>
    </div>
  </div>
</div>
