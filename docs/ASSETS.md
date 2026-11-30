# 3D 에셋 규칙 (아트 팀 ↔ 개발)

코드는 에셋을 **키**로만 요청합니다. 아트 팀은 Blender 에서 `.glb` 를 만들어
`apps/client/public/assets/models/` 에 넣고 `apps/client/public/assets/manifest.json` 에 경로만 적으면 교체됩니다.
로드에 실패하면 자동으로 임시 도형이 나오므로 게임이 멈추지 않습니다.

```json
"piece.default": { "url": "/assets/models/piece.glb", "scale": 1 }
```

## 현재 키 목록

| 키 | 용도 | 기준 크기 |
| --- | --- | --- |
| `board.tile.start` | 출발 칸 | 약 0.92 x 0.12 x 0.92, 윗면이 y≈0.12 |
| `board.tile.normal` | 일반 칸 | 위와 동일 |
| `board.base` | 보드 받침 | 1 x 0.2 x 1 (코드가 가로세로로 늘림) |
| `piece.default` | 플레이어 말 | 높이 약 0.65, 지름 약 0.4 |
| `dice.d6` | 주사위 | 0.6 정육면체, 아래 면 배치 규칙 |

## 내보내기 규칙
- 형식: glTF Binary (`.glb`), Blender 기본 내보내기 (+Y Up)
- 단위: 1 칸 = 1 유닛 (Blender 1m)
- 원점: 바닥 중앙, 바닥이 y=0
- 정면: -Z 방향을 바라보게
- 머티리얼: PBR (Principled BSDF). 텍스처는 2K 이하
- **플레이어 색**: 말에서 플레이어 색으로 바뀌어야 하는 부분은 머티리얼 이름을 `PlayerColor` 로
- 주사위 면 배치: +X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5
- 폴리곤: 말 5천 이하, 칸 1천 이하 권장 (8명 + 보드가 방송 PC 에서 함께 돌아야 함)

## 검수 체크리스트
- [ ] manifest 등록 후 콘솔에 `[assets] ... 로드 실패` 경고가 없는지
- [ ] 크기/원점이 임시 도형과 같은 자리에 맞는지
- [ ] 말 색이 플레이어마다 다르게 나오는지
- [ ] 파일 크기 (말 1MB, 보드 전체 5MB 이하 목표)
