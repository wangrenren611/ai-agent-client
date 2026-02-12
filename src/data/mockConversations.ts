import type { ConversationItem } from "../types/chat";

export const mockConversations: ConversationItem[] = [
  {
    id: "session-001",
    title: "Windows 远程排障",
    preview: "已输出诊断报告，包含工具执行、待办和修改文件。",
    updatedAt: "今天 16:42",
    unreadCount: 1,
    messages: [
      {
        id: "m-1",
        role: "user",
        content: "帮我检查一下这台机器为什么无法访问内网 Git 服务。",
        timestamp: "16:28",
      },
      {
        id: "m-2",
        role: "agent",
        content: "已开始排障流程。",
        markdown:
          "### 网络排障结论\n\n- DNS 解析正常\n- SSH 22 端口在内网策略上被拒绝\n- 建议开放目标机器 `22/443`\n\n```bash\n# probe\nnc -vz git.internal.local 22\n```",
        timestamp: "16:30",
        tools: [
          {
            id: "tool-1",
            name: "network.scan",
            status: "success",
            summary: "扫描了目标主机端口状态",
            durationMs: 842,
          },
          {
            id: "tool-2",
            name: "firewall.audit",
            status: "success",
            summary: "定位到内网安全组规则拒绝",
            durationMs: 573,
          },
        ],
        todos: [
          { id: "todo-1", text: "确认安全组变更审批单", status: "done" },
          { id: "todo-2", text: "开放 10.20.0.0/16 到 Git 主机 22 端口", status: "doing" },
          { id: "todo-3", text: "复测 clone/pull", status: "todo" },
        ],
        modifiedFiles: [
          {
            path: "infra/security-group-prod.tf",
            changeType: "modified",
            summary: "放通 22 端口来源网段",
          },
          {
            path: "reports/network-diagnosis.md",
            changeType: "created",
            summary: "新增诊断结论和执行记录",
          },
        ],
      },
      {
        id: "m-3",
        role: "user",
        content: "把最终建议整理成可执行清单。",
        timestamp: "16:35",
      },
      {
        id: "m-4",
        role: "agent",
        content: "已整理完成。",
        markdown:
          "## 可执行清单\n\n1. 申请网络策略变更\n2. 更新 Terraform 配置并提交 MR\n3. 执行回归验证并归档报告",
        timestamp: "16:42",
      },
    ],
  },
  {
    id: "session-002",
    title: "自动化脚本优化",
    preview: "脚本已拆分为三段，执行时间下降 37%。",
    updatedAt: "今天 14:09",
    messages: [
      {
        id: "m-5",
        role: "user",
        content: "批量脚本太慢，先帮我找瓶颈。",
        timestamp: "13:53",
      },
      {
        id: "m-6",
        role: "agent",
        content:
          "瓶颈在串行 I/O。已改为任务分片 + 并发队列，平均总耗时从 11m 降到 6m55s。",
        timestamp: "14:09",
      },
    ],
  },
  {
    id: "session-003",
    title: "组件展示测试",
    preview: "这里专门用于测试 Tool/Todo/Files/Markdown 组件。",
    updatedAt: "今天 10:26",
    messages: [
      {
        id: "m-7",
        role: "user",
        content: "给我一条完整测试消息，覆盖所有展示组件。",
        timestamp: "10:22",
      },
      {
        id: "m-8",
        role: "agent",
        content: "测试消息已生成。",
        markdown:
          "### 测试消息\n\n- 支持 **Markdown**\n- 支持任务状态\n- 支持文件改动展示",
        timestamp: "10:26",
        tools: [
          {
            id: "tool-3",
            name: "repo.diff",
            status: "running",
            summary: "正在比对最新改动",
          },
          {
            id: "tool-4",
            name: "tests.run",
            status: "pending",
            summary: "等待执行测试套件",
          },
          {
            id: "tool-5",
            name: "lint.check",
            status: "failed",
            summary: "检测到 1 处未使用变量",
            durationMs: 1210,
          },
        ],
        todos: [
          { id: "todo-4", text: "修复 lint 问题", status: "todo" },
          { id: "todo-5", text: "重跑单测", status: "todo" },
        ],
        modifiedFiles: [
          {
            path: "src/components/chat/ChatMessage.tsx",
            changeType: "modified",
            summary: "接入多类型消息渲染",
          },
          {
            path: "src/components/message/ToolListCard.tsx",
            changeType: "created",
            summary: "新增工具调用展示组件",
          },
          {
            path: "src/legacy/unused.ts",
            changeType: "deleted",
            summary: "删除废弃逻辑",
          },
        ],
      },
    ],
  },
];
