# Ralph ルーティングルール

## 重要: トリガーの一意性

**1つのトリガーは1つのhatにのみ割り当て可能**

### エラー例

```yaml
# NG: 同じトリガーを複数のhatが使用
hats:
  backend:
    triggers:
      - "plan.ready"  # 重複!
  frontend:
    triggers:
      - "plan.ready"  # 重複!
```

```
Error: Configuration validation failed
Caused by:
    Ambiguous routing: trigger 'plan.ready' is claimed by both 'frontend' and 'backend'
```

### 解決方法

各hatに固有のトリガーを割り当てる:

```yaml
# OK: トリガーが一意
hats:
  planner:
    publishes:
      - "backend.ready"
      - "frontend.ready"

  backend:
    triggers:
      - "backend.ready"  # 固有
    publishes:
      - "backend.done"

  frontend:
    triggers:
      - "frontend.ready"  # 固有
    publishes:
      - "frontend.done"
```

## 並列実行パターン

複数のhatを並列実行したい場合、上流のhatが複数のイベントを発行する:

```
planner
   |
   +---> backend.ready ---> backend ---> backend.done ---+
   |                                                      |
   +---> frontend.ready --> frontend --> frontend.done --+
                                                          |
                                                          v
                                                     integrator
```

## チェックリスト

- [ ] 各トリガーが1つのhatにのみ使用されているか
- [ ] 並列実行が必要な場合、上流hatが複数イベントを発行しているか
- [ ] イベント名が役割を明確に示しているか（例: `backend.ready`, `frontend.done`）
