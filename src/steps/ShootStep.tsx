import {useCallback, useEffect, useState, type CSSProperties} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Center} from '@astryxdesign/core/Center';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Icon} from '@astryxdesign/core/Icon';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Banner} from '@astryxdesign/core/Banner';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Spinner} from '@astryxdesign/core/Spinner';
import {FILTERS, FRAMES, OUT_H, OUT_W, type FilterId, type FrameId} from '../camera/render';
import {usePixelCamera, type CameraMode} from '../camera/usePixelCamera';
import {CameraIcon, FlipIcon, SnowIcon} from '../camera/icons';

export const SHOT_COUNT = 5;

const MODES: {id: CameraMode; label: string; hint: string}[] = [
  {id: 'pixel', label: '픽셀', hint: '8비트 게임 화면처럼 픽셀로 바꿔요'},
  {id: 'deco', label: '기본 + 장식', hint: '실제 사진 그대로, 픽셀 크리스마스 장식만 얹어요'},
  {id: 'plain', label: '기본', hint: '아무 효과 없는 그냥 카메라예요'},
];

const fill: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  imageRendering: 'pixelated',
  objectFit: 'cover',
};
// Two columns that share one row on wide screens and each take the full
// width once they wrap.
const viewfinderCol: CSSProperties = {flexBasis: 560, flexGrow: 3, flexShrink: 1, minWidth: 0};
const controlsCol: CSSProperties = {flexBasis: 340, flexGrow: 1, flexShrink: 1, minWidth: 0};

export function ShootStep({
  shots,
  onShot,
  onReset,
  onDone,
  onBack,
}: {
  shots: string[];
  onShot: (src: string, index: number) => void;
  onReset: () => void;
  onDone: () => void;
  onBack: () => void;
}) {
  const [mode, setMode] = useState<CameraMode>('pixel');
  const [frame, setFrame] = useState<FrameId>('lights');
  const [filter, setFilter] = useState<FilterId>('eight');
  const [pixelSize, setPixelSize] = useState(8);
  const [interval, setIntervalSec] = useState('3');
  const [hasSnow, setHasSnow] = useState(true);
  const [isMirrored, setIsMirrored] = useState(true);
  const [hasSound, setHasSound] = useState(true);

  const cam = usePixelCamera(
    {mode, frame, filter, pixelSize, hasSnow, isMirrored, hasSound},
    onShot,
    () => window.setTimeout(onDone, 900),
  );

  const canShoot = cam.source === 'camera' || cam.source === 'demo';
  const begin = useCallback(() => {
    onReset();
    cam.runSession(SHOT_COUNT, Number(interval));
  }, [cam, interval, onReset]);

  // Space bar starts the session.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.code !== 'Space' || el?.closest('input, button, [role="slider"], [role="radio"], [role="tab"]')) return;
      e.preventDefault();
      if (canShoot && !cam.isRunning) begin();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [begin, cam.isRunning, canShoot]);

  const isOff = cam.source === 'off' || cam.source === 'starting';
  const isBlocked = cam.source === 'denied' || cam.source === 'unavailable' || cam.source === 'insecure';

  return (
    <VStack gap={6}>
      {cam.source === 'denied' && (
        <Banner
          status="error"
          title="카메라 권한이 막혀 있어요"
          description="주소창 왼쪽의 사이트 정보(자물쇠·설정 아이콘) → 카메라 → ‘허용’으로 바꾼 뒤 아래 ‘다시 시도’를 눌러 주세요. 그래도 안 되면 새로고침해 주세요."
          endContent={<Button label="다시 시도" size="sm" onClick={() => void cam.start()} />}
        />
      )}
      {cam.source === 'unavailable' && (
        <Banner
          status="warning"
          title="카메라를 찾지 못했어요"
          description="카메라가 연결돼 있는지, 다른 앱(화상회의 등)이 카메라를 쓰고 있지 않은지 확인해 주세요."
          endContent={<Button label="다시 시도" size="sm" onClick={() => void cam.start()} />}
        />
      )}
      {cam.source === 'insecure' && (
        <Banner
          status="warning"
          title="이 주소에서는 카메라를 켤 수 없어요"
          description="브라우저는 https 또는 localhost 주소에서만 카메라를 허용해요. 촬영은 이 컴퓨터에서 http://localhost:5178 로 열어 주세요."
        />
      )}

      <HStack gap={6} wrap="wrap" vAlign="start">
        <StackItem style={viewfinderCol}>
          <VStack gap={4}>
            <Card padding={0}>
              <AspectRatio ratio={4 / 3}>
                {canShoot ? (
                  <canvas
                    ref={cam.canvasRef}
                    width={OUT_W}
                    height={OUT_H}
                    style={fill}
                    role="img"
                    aria-label="픽셀 카메라 미리보기"
                  />
                ) : (
                  <Center padding={6}>
                    {cam.source === 'starting' ? (
                      <Spinner size="xl" label="브라우저가 묻는 카메라 권한에 ‘허용’을 눌러 주세요" />
                    ) : (
                      <EmptyState
                        icon={<Icon icon={CameraIcon} size="lg" color="accent" />}
                        title={isBlocked ? '카메라를 켤 수 없어요' : '카메라를 켜 주세요'}
                        description={
                          isBlocked
                            ? '위 안내를 확인하거나, 카메라 없이 데모 장면으로 체험해 보세요.'
                            : '버튼을 누르면 브라우저가 카메라 사용을 물어봐요. ‘허용’을 누르면 바로 촬영할 수 있어요.'
                        }
                        actions={
                          <>
                            {!isBlocked && (
                              <Button
                                variant="primary"
                                label="카메라 허용하고 켜기"
                                icon={<Icon icon={CameraIcon} />}
                                onClick={() => void cam.start()}
                              />
                            )}
                            <Button variant="ghost" label="카메라 없이 데모로" onClick={cam.switchToDemo} />
                          </>
                        }
                      />
                    )}
                  </Center>
                )}
              </AspectRatio>
            </Card>

            <HStack gap={3} vAlign="center" wrap="wrap">
              {cam.isRunning ? (
                <Button
                  variant="primary"
                  size="lg"
                  label={cam.countdown ? `${cam.countdown}…` : '찰칵!'}
                  icon={<Icon icon={CameraIcon} />}
                  isDisabled
                />
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  label={shots.length > 0 ? '처음부터 다시 찍기' : `촬영 시작 (${SHOT_COUNT}장)`}
                  icon={<Icon icon={CameraIcon} />}
                  isDisabled={!canShoot || isOff}
                  onClick={begin}
                  tooltip="스페이스바로도 시작할 수 있어요"
                />
              )}
              {cam.isRunning && <Button variant="ghost" label="중단" onClick={cam.cancelSession} />}
              {cam.hasMultipleCameras && cam.source === 'camera' && !cam.isRunning && (
                <IconButton
                  label="카메라 전환"
                  icon={<Icon icon={FlipIcon} />}
                  tooltip="앞/뒤 카메라 전환"
                  onClick={cam.flip}
                />
              )}
              <StackItem size="fill">
                <Text color="secondary">
                  {cam.source === 'camera'
                    ? '라이브 카메라'
                    : cam.source === 'demo'
                      ? '데모 장면'
                      : cam.source === 'starting'
                        ? '카메라를 여는 중…'
                        : '카메라 꺼짐'}
                </Text>
              </StackItem>
              {cam.source === 'demo' && <Button variant="secondary" label="카메라 켜기" onClick={() => void cam.start()} />}
            </HStack>

            <VStack gap={3}>
              <ProgressBar
                label="촬영한 사진"
                value={shots.length}
                max={SHOT_COUNT}
                hasValueLabel
                formatValueLabel={(v: number, m: number) => `${v} / ${m}장`}
              />
              <Grid columns={SHOT_COUNT} gap={2}>
                {Array.from({length: SHOT_COUNT}, (_, i) => (
                  <Card key={i} padding={0} variant="muted">
                    <AspectRatio ratio={4 / 3}>
                      {shots[i] ? (
                        <img src={shots[i]} alt={`${i + 1}번째 사진`} style={fill} />
                      ) : (
                        <Center>
                          <Text color="secondary">{i + 1}</Text>
                        </Center>
                      )}
                    </AspectRatio>
                  </Card>
                ))}
              </Grid>
            </VStack>
          </VStack>
        </StackItem>

        <StackItem style={controlsCol}>
          <Card padding={5}>
            <VStack gap={5}>
              <HStack gap={2} vAlign="center">
                <Icon icon={SnowIcon} color="info" />
                <Heading level={2}>촬영 설정</Heading>
              </HStack>

              <VStack gap={2}>
                <Text type="label">촬영 모드</Text>
                <SegmentedControl
                  label="촬영 모드"
                  value={mode}
                  onChange={v => setMode(v as CameraMode)}
                  layout="fill"
                  isDisabled={cam.isRunning}>
                  {MODES.map(m => (
                    <SegmentedControlItem key={m.id} value={m.id} label={m.label} />
                  ))}
                </SegmentedControl>
                <Text color="secondary">{MODES.find(m => m.id === mode)?.hint}</Text>
              </VStack>

              {mode === 'pixel' && (
                <VStack gap={2}>
                  <Text type="label">픽셀 필터</Text>
                  <SegmentedControl label="픽셀 필터" value={filter} onChange={v => setFilter(v as FilterId)} layout="fill" size="sm">
                    {FILTERS.map(f => (
                      <SegmentedControlItem key={f.id} value={f.id} label={f.label} />
                    ))}
                  </SegmentedControl>
                </VStack>
              )}

              <VStack gap={2}>
                <Text type="label">컷 사이 카운트다운</Text>
                <SegmentedControl label="컷 사이 카운트다운" value={interval} onChange={setIntervalSec} layout="fill" size="sm" isDisabled={cam.isRunning}>
                  <SegmentedControlItem value="3" label="3초" />
                  <SegmentedControlItem value="5" label="5초" />
                  <SegmentedControlItem value="10" label="10초" />
                </SegmentedControl>
              </VStack>

              {mode !== 'plain' && (
                <VStack gap={2}>
                  <Text type="label">픽셀 장식 프레임</Text>
                  <SegmentedControl label="픽셀 장식 프레임" value={frame} onChange={v => setFrame(v as FrameId)} layout="fill" size="sm">
                    {FRAMES.map(f => (
                      <SegmentedControlItem key={f.id} value={f.id} label={f.label} />
                    ))}
                  </SegmentedControl>
                </VStack>
              )}

              {mode === 'pixel' && (
              <Slider
                label="픽셀 크기"
                value={pixelSize}
                onChange={(v: number) => setPixelSize(v)}
                min={4}
                max={20}
                step={1}
                valueDisplay="text"
                formatValue={(v: number) => `${v}×`}
                description="클수록 더 굵고 레트로해져요"
              />
              )}

              <VStack gap={3}>
                {mode !== 'plain' && (
                  <Switch label="픽셀 눈 내리기" value={hasSnow} onChange={setHasSnow} labelSpacing="spread" labelPosition="start" />
                )}
                <Switch label="거울 모드" value={isMirrored} onChange={setIsMirrored} labelSpacing="spread" labelPosition="start" />
                <Switch label="8비트 효과음" value={hasSound} onChange={setHasSound} labelSpacing="spread" labelPosition="start" />
              </VStack>

              <Button variant="ghost" label="레이아웃 다시 고르기" onClick={onBack} isDisabled={cam.isRunning} />
            </VStack>
          </Card>
        </StackItem>
      </HStack>
    </VStack>
  );
}
