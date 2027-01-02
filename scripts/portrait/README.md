# NeoPoly 인물 모델 제작 자료

## 인체 메시

Dan Ulrich의 Body Female - Realistic 및 Body Male - Realistic 컬렉션을 사용했다. [Blender Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/human-base-meshes-bundle-v1.4.1.zip)에 포함된 각 컬렉션의 라이선스는 [CC0](https://creativecommons.org/publicdomain/zero/1.0/)이다.

- female.npz와 male.npz는 두 컬렉션의 2단계 멀티레졸루션에서 머리와 목을 분리한 데이터다. points 배열은 밀리미터 단위이며 정면이 +Y, 위가 +Z이다. 여성 메시의 기준 높이는 1534mm, 남성은 1573.70663mm다. quads는 사각면의 정점 번호, regions는 원본 면 그룹이다.
- ../elf/hand.npz 및 ../elf/leggings.npz는 같은 여성 컬렉션에서 손과 골반 및 다리를 분리한 데이터다. 모델 생성 시 손의 각도와 손가락 길이를 조정하고, 다리에는 가죽옷의 주름과 압박을 적용한다.
- ../elf/drape.npz는 앞뒤 원화의 좌우 윤곽을 함께 맞춘 최종 보정 격자다. 각 높이에서 모델 윤곽을 양쪽 원화와 대조하고, 차이가 줄어드는 가로 이동량을 주변으로 부드럽게 분산했다. 한 칸은 원화상 3픽셀이다. 위치는 왼쪽 아래 (-240, -20)부터 시작한다. fit.py는 이 변위를 모델의 3D 정점에 한 번 적용한다.

## 기준 이미지

원작의 기준은 public/images/Discover_in_elf03.png와 Discover_in_Street02.png다. refs 폴더의 엘프, 스트릿 얼굴, 재킷과 흉갑은 프로젝트의 캐릭터 이미지에서 확대한 해석을 담은 OpenAI 이미지 생성 결과다. 매칭되는 txt에 생성 지시문을 기록했다. fit.py는 얼굴 시트에서 색과 표면 디테일을 표본 추출한다. 두 캐릭터의 눈, 눈꺼풀, 귀, 헤어와 의상은 회전 가능한 기하 구조로 내보낸다.

## 제작 및 검증

Blender 5.2에서 프로젝트 루트를 작업 위치로 사용했다. GLB와 편집용 원본, 정사영 검수 이미지를 별도 경로에 출력할 수 있다.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/build_elf.py -- --output /tmp/elf/archer.glb --source /tmp/elf/Elf-Archer.blend
blender -b --factory-startup --python-exit-code 1 -P scripts/build_elf.py -- --input /tmp/elf/archer.glb --center 0,0,350 --scale 745 --size 1250 --samples 7 --transparent --preview /tmp/elf/glb --angles=0,90,180,-40
node scripts/compare_elf.mjs /tmp/elf/glb /tmp/elf/comparison
blender -b --factory-startup --python-exit-code 1 -P scripts/build_street.py -- --output /tmp/street/athlete.glb --source /tmp/street/Street-Athlete.blend
```

전신 점수는 원화와 같은 각도의 정사영 실루엣에서 교집합 면적을 합집합 면적으로 나눈 값이다. 활은 정면과 후면만 따로 측정한다. 얼굴의 닮은 정도나 재질은 점수에 포함되지 않는다.
