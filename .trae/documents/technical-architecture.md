## 1. Architecture Design

```mermaid
graph TD
    subgraph 前端
        A["React 18 + TypeScript"] --> B["录入页 EntryPage"]
        A --> C["复盘页 ReviewPage"]
        B --> D["重量守恒校验 Hook"]
        C --> E["桑基图组件 (ECharts)"]
        C --> F["指标面板组件"]
    end
    
    subgraph 后端
        G["Express 4 + TypeScript"] --> H["录入 API"]
        G --> I["查询 API"]
        H --> J["重量守恒校验模块"]
        I --> K["桑基数据组装模块"]
        I --> L["指标计算模块"]
        J --> M["SQLite 数据库"]
        K --> M
        L --> M
    end
    
    subgraph 容器化
        N["Docker Compose"] --> O["前端容器 (nginx)"]
        N --> P["后端容器 (node)"]
    end
```

## 2. Technology Description

- **前端**：React@18 + TypeScript + Vite@5 + TailwindCSS@3 + React Router@6 + Zustand + ECharts@5 + Lucide React
- **后端**：Express@4 + TypeScript + better-sqlite3 + cors
- **数据库**：SQLite（文件存储，无需额外服务）
- **初始化工具**：vite-init react-express-ts 模板
- **容器化**：Docker + Docker Compose，前端 nginx 代理，后端 node 服务

## 3. Route Definitions

| Route | Purpose |
|-------|---------|
| `/` | 录入页（默认首页） |
| `/review` | 复盘页 |

## 4. API Definitions

### 类型定义

```typescript
// shared/types.ts
export type DirectionType = '锯材' | '木片' | '薪材' | '弃料';

export interface DirectionItem {
  id: string;
  type: DirectionType;
  weight: number;
}

export interface LogEntry {
  id: string;
  logNo: string;
  grossWeight: number;
  directions: DirectionItem[];
  createdAt: string;
}

export interface ValidationResult {
  valid: boolean;
  message: string;
  totalWeight: number;
  remaining: number;
}

export interface SankeyNode {
  name: string;
}

export interface SankeyLink {
  source: string;
  target: string;
  value: number;
}

export interface SankeyData {
  nodes: SankeyNode[];
  links: SankeyLink[];
}

export interface DirectionRatio {
  type: DirectionType;
  weight: number;
  ratio: number;
  color: string;
}

export interface MetricsData {
  ratios: DirectionRatio[];
  wasteRate: number;
  grossWeight: number;
  totalUsed: number;
}
```

### API 接口

#### POST /api/logs
录入原木记录

**Request Body:**
```typescript
{
  logNo: string;
  grossWeight: number;
  directions: Array<{
    type: DirectionType;
    weight: number;
  }>;
}
```

**Response (200):**
```typescript
{
  success: true;
  data: LogEntry;
}
```

**Response (400):**
```typescript
{
  success: false;
  error: string;
  validation: ValidationResult;
}
```

#### GET /api/logs
获取所有原木记录列表

**Response (200):**
```typescript
{
  success: true;
  data: LogEntry[];
}
```

#### GET /api/logs/:id
获取单条原木记录详情

**Response (200):**
```typescript
{
  success: true;
  data: LogEntry;
}
```

#### GET /api/logs/:id/sankey
获取桑基图数据

**Response (200):**
```typescript
{
  success: true;
  data: SankeyData;
}
```

#### GET /api/logs/:id/metrics
获取指标数据

**Response (200):**
```typescript
{
  success: true;
  data: MetricsData;
}
```

## 5. Server Architecture Diagram

```mermaid
graph TD
    A["API 路由层 (routes/)"] --> B["业务逻辑层 (services/)"]
    B --> C["数据访问层 (repositories/)"]
    C --> D["SQLite 数据库"]
    
    subgraph 业务逻辑层
        B1["重量守恒校验服务"]
        B2["桑基数据组装服务"]
        B3["指标计算服务"]
    end
    
    B --> B1
    B --> B2
    B --> B3
```

## 6. Data Model

### 6.1 Data Model Definition

```mermaid
erDiagram
    LOG_ENTRY ||--o{ DIRECTION_ITEM : has
    
    LOG_ENTRY {
        string id PK
        string logNo UK
        number grossWeight
        datetime createdAt
    }
    
    DIRECTION_ITEM {
        string id PK
        string logEntryId FK
        string type
        number weight
    }
```

### 6.2 Data Definition Language

```sql
-- 原木记录表
CREATE TABLE IF NOT EXISTS log_entries (
  id TEXT PRIMARY KEY,
  log_no TEXT UNIQUE NOT NULL,
  gross_weight REAL NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 去向明细表
CREATE TABLE IF NOT EXISTS direction_items (
  id TEXT PRIMARY KEY,
  log_entry_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('锯材', '木片', '薪材', '弃料')),
  weight REAL NOT NULL,
  FOREIGN KEY (log_entry_id) REFERENCES log_entries(id) ON DELETE CASCADE
);

-- 索引
CREATE INDEX IF NOT EXISTS idx_direction_items_log_entry_id ON direction_items(log_entry_id);
```

## 7. 模块职责划分

### 重量守恒校验模块
- **文件**：`api/services/validationService.ts`, `src/utils/validation.ts`
- **职责**：校验去向重量之和 ≤ 毛重，前端实时校验 + 后端二次校验

### 桑基数据组装模块
- **文件**：`api/services/sankeyService.ts`, `src/utils/sankey.ts`
- **职责**：将原木记录转换为 ECharts 桑基图标准数据格式（nodes + links）

### 指标计算模块
- **文件**：`api/services/metricsService.ts`, `src/utils/metrics.ts`
- **职责**：计算各去向占比、弃料率（百分比一位小数）

## 8. Docker 配置

- **前端 Dockerfile**：多阶段构建，build 产物由 nginx 提供服务
- **后端 Dockerfile**：node 镜像，运行 express 服务
- **docker-compose.yml**：一键启动前后端，前端暴露 80 端口，后端暴露 3001 端口，使用 volume 持久化 SQLite 数据
