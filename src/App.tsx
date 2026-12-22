import {useCallback, useEffect, useMemo, useState, type CSSProperties} from 'react';
import {VStack, Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {Center} from '@astryxdesign/core/Center';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Section} from '@astryxdesign/core/Section';
import {Icon} from '@astryxdesign/core/Icon';
import {Badge} from '@astryxdesign/core/Badge';
import {Stepper, Step} from '@astryxdesign/core/Stepper';
import type {LayoutId} from './camera/collage';
import {TreeIcon} from './camera/icons';
import {LayoutStep} from './steps/LayoutStep';
import {ShootStep, SHOT_COUNT} from './steps/ShootStep';
import {PickStep, PICK_COUNT} from './steps/PickStep';
import {ResultStep} from './steps/ResultStep';

const IS_STATIC = import.meta.env.VITE_STATIC === '1';

// ─── Styles (structural only; colors and spacing come from tokens) ──────────

const outer: CSSProperties = {
  maxWidth: 1200,
  width: '100%',
  paddingInline: 'var(--spacing-6)',
  paddingBlock: 'var(--spacing-8)',
};
const textCenter: CSSProperties = {textAlign: 'center'};

function daysToChristmas(now = new Date()) {
  const xmas = new Date(now.getFullYear(), 11, 25);
  if (now.getMonth() === 11 && now.getDate() > 25) xmas.setFullYear(now.getFullYear() + 1);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((xmas.getTime() - today.getTime()) / 86_400_000);
}

type StepIndex = 0 | 1 | 2 | 3;

export default function App() {
  const [step, setStep] = useState<StepIndex>(0);
  const [layout, setLayout] = useState<LayoutId>('strip');
  const [shots, setShots] = useState<string[]>([]);
  const [picked, setPicked] = useState<number[]>([]);

  useEffect(() => {
    void document.fonts?.load('8px Galmuri7');
    void document.fonts?.load('28px Galmuri14');
    void document.fonts?.load('11px Galmuri11');
  }, []);

  const handleShot = useCallback((src: string, index: number) => {
    setShots(prev => {
      const next = [...prev];
      next[index] = src;
      return next;
    });
  }, []);
  const resetShots = useCallback(() => {
    setShots([]);
    setPicked([]);
  }, []);
  const goPick = useCallback(() => setStep(2), []);

  const pickedShots = useMemo(() => picked.map(i => shots[i]).filter(Boolean), [picked, shots]);

  // Furthest step the user may jump back to from the stepper.
  const reachable: StepIndex =
    shots.length >= SHOT_COUNT ? (picked.length === PICK_COUNT ? 3 : 2) : 1;

  const dday = daysToChristmas();

  return (
    <Layout
      height="fill"
      content={
        <LayoutContent role="main" padding={0}>
          <Center axis="horizontal">
            <VStack gap={8} style={outer}>
              {/* Header */}
              <Center axis="horizontal">
                <Section variant="transparent" maxWidth={760} padding={0}>
                  <VStack gap={5} hAlign="center" style={textCenter}>
                    <VStack gap={2} hAlign="center">
                      <HStack gap={2} vAlign="center">
                        <Icon icon={TreeIcon} color="success" size="lg" />
                        <Badge variant="red" label={dday === 0 ? '메리 크리스마스!' : `D-${dday}`} />
                      </HStack>
                      <Heading level={1}>픽셀 메리 포토부스</Heading>
                      <Text color="secondary" textWrap="balance">
                        레이아웃을 고르고, {SHOT_COUNT}장을 연속으로 찍고, 베스트 {PICK_COUNT}장으로 8비트
                        크리스마스 콜라주를 만들어요. 완성되면 {IS_STATIC ? '사진 앨범에 바로 저장!' : 'QR로 휴대폰에 바로 저장!'}
                      </Text>
                    </VStack>
                  </VStack>
                </Section>
              </Center>

              <Stepper
                activeStep={step}
                onStepClick={i => {
                  if (i <= reachable && i !== step) setStep(i as StepIndex);
                }}
                density="compact"
                horizontalOptions={{minimumStepWidth: 96, collapsedVariant: 'withLabel'}}>
                <Step step={0} label="레이아웃" description="콜라주 모양" />
                <Step step={1} label="촬영" description={`${SHOT_COUNT}장 연속`} isDisabled={reachable < 1} />
                <Step step={2} label="고르기" description={`베스트 ${PICK_COUNT}장`} isDisabled={reachable < 2} />
                <Step step={3} label="완성" description={IS_STATIC ? '앨범 저장' : 'QR 저장'} isDisabled={reachable < 3} />
              </Stepper>

              {step === 0 && <LayoutStep layout={layout} onLayoutChange={setLayout} onNext={() => setStep(1)} />}
              {step === 1 && (
                <ShootStep
                  shots={shots}
                  onShot={handleShot}
                  onReset={resetShots}
                  onDone={goPick}
                  onBack={() => setStep(0)}
                />
              )}
              {step === 2 && (
                <PickStep
                  shots={shots}
                  picked={picked}
                  onPickedChange={setPicked}
                  onRetake={() => {
                    resetShots();
                    setStep(1);
                  }}
                  onNext={() => setStep(3)}
                />
              )}
              {step === 3 && pickedShots.length === PICK_COUNT && (
                <ResultStep
                  layout={layout}
                  shots={pickedShots}
                  onRepick={() => setStep(2)}
                  onRestart={() => {
                    resetShots();
                    setStep(0);
                  }}
                />
              )}
            </VStack>
          </Center>
        </LayoutContent>
      }
    />
  );
}
