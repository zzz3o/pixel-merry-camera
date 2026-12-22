import {useEffect, useState, type CSSProperties} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {Center} from '@astryxdesign/core/Center';
import {Text, Heading} from '@astryxdesign/core/Text';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {LAYOUTS, placeholderShots, renderCollage, type LayoutId} from '../camera/collage';
import {CameraIcon} from '../camera/icons';

// Cards fill the content width in equal columns instead of fixed widths.
const cardGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))',
  gap: 'var(--spacing-4)',
};
const previewImg: CSSProperties = {
  maxHeight: 200,
  maxWidth: '100%',
  imageRendering: 'pixelated',
};

export function LayoutStep({
  layout,
  onLayoutChange,
  onNext,
}: {
  layout: LayoutId;
  onLayoutChange: (l: LayoutId) => void;
  onNext: () => void;
}) {
  const [previews, setPreviews] = useState<Partial<Record<LayoutId, string>>>({});

  useEffect(() => {
    let cancelled = false;
    const shots = placeholderShots();
    void Promise.all(
      LAYOUTS.map(async l => {
        const c = await renderCollage(shots, {layout: l.id, deco: 'pine', title: 'MERRY XMAS', hasDate: true});
        return [l.id, c.toDataURL('image/png')] as const;
      }),
    ).then(entries => {
      if (!cancelled) setPreviews(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <VStack gap={6}>
      <VStack gap={1}>
        <Heading level={2}>어떤 콜라주로 만들까요?</Heading>
        <Text color="secondary">5장을 연속으로 찍고, 그중 마음에 드는 3장을 이 칸에 넣어요.</Text>
      </VStack>

      <SelectableCardGroup
        label="콜라주 레이아웃"
        isLabelHidden
        controlStyle={cardGrid}
        value={layout}
        onChange={(v: string) => onLayoutChange(v as LayoutId)}>
        {LAYOUTS.map(l => (
          <SelectableCard key={l.id} value={l.id} label={l.label} padding={4}>
            <VStack gap={3}>
              <Center height={200}>
                {previews[l.id] ? (
                  <img src={previews[l.id]} alt={`${l.label} 미리보기`} style={previewImg} />
                ) : (
                  <Text color="secondary">그리는 중…</Text>
                )}
              </Center>
              <VStack gap={0.5}>
                <Heading level={3}>{l.label}</Heading>
                <Text color="secondary">{l.description}</Text>
              </VStack>
            </VStack>
          </SelectableCard>
        ))}
      </SelectableCardGroup>

      <HStack hAlign="end">
        <Button
          variant="primary"
          size="lg"
          label="이 레이아웃으로 촬영하기"
          icon={<Icon icon={CameraIcon} />}
          onClick={onNext}
        />
      </HStack>
    </VStack>
  );
}
