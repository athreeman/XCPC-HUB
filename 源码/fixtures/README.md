# 离线测试说明

所有题号、日期和用户均为合成样本，只在隔离测试中使用。固定测试时钟为 2026-12-27 10:00 UTC。不要向 CF 或 AtCoder 查询这些测试用户。

- picker.json。testA、testB、testC 分别对应甲、乙、丙。每个用例从原始快照单独开始。expected_candidates 是无序集合。通过 order_stub 指定顺序时再按序比较。缺失 rating 的题不得补零。
- stats.json。rows 是已统一的提交格式。依次重放 updates，各步按平台、账号和提交 ID 覆盖或插入，检查 expected。重复重放同 ID 不能增加提交数。生成 retention 的测试数据时从 ID 1 起，每秒一条。
- dialog.jsonl 包含一组模拟的双向消息。direction 指示方向，message 才是传输的单行对象。按顺序处理 t1 与 t2。t1 的结果为 D、C。t2 取消后仍收到单题 C 的迟到结果。数据库和列表必须仍为 D、C，原完成时间不变。该文件是建议协议的测试输入，不是软件联调记录。
