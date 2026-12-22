import type {CSSProperties} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {AspectRatio} from '@astryxdesign/core/AspectRatio';
import {Text, Heading} from '@astryxdesign/core/Text';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Button} from '@astryxdesign/core/Button';
import {Badge} from '@astryxdesign/core/Badge';
import {Icon} from '@astryxdesign/core/Icon';
import {GiftIcon} from '../camera/icons';

export const PICK_COUNT = 3;

// Five equal columns on wide screens, fewer as the width shrinks.
const cardGrid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 190px), 1fr))',
  gap: 'var(--spacing-4)',
};

const fill: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  imageRendering: 'pixelated',
  objectFit: 'cover',
};

export function PickStep({
  shots,
  picked,
  onPickedChange,
  onRetake,
  onNext,
}: {
  shots: string[];
  /** Shot indexes in the order they were chosen (= order in the collage). */
  picked: number[];
  onPickedChange: (next: number[]) => void;
  onRetake: () => void;
  onNext: () => void;
}) {
  const handleChange = (values: string[]) => {
    const next = values.map(Number);
    const kept = picked.filter(i => next.includes(i));
    const added = next.filter(i => !picked.includes(i));
    onPickedChange([...kept, ...added].slice(0, PICK_COUNT));
  };
  const isFull = picked.length >= PICK_COUNT;

  return (
    <VStack gap={6}>
      <HStack gap={4} vAlign="end" hAlign="between" wrap="wrap">
        <VStack gap={1}>
          <Heading level={2}>베스트 컷 {PICK_COUNT}장을 골라 주세요</Heading>
          <Text color="secondary">
            고른 순서대로 콜라주에 들어가요. 지금 {picked.length} / {PICK_COUNT}장
          </Text>
        </VStack>
        {picked.length > 0 && <Button variant="ghost" label="선택 해제" onClick={() => onPickedChange([])} />}
      </HStack>

      <SelectableCardGroup
        label="콜라주에 넣을 사진"
        isLabelHidden
        type="multiple"
        controlStyle={cardGrid}
        value={picked.map(String)}
        onChange={handleChange}>
        {shots.map((src, i) => {
          const order = picked.indexOf(i);
          return (
            <SelectableCard
              key={i}
              value={String(i)}
              label={`${i + 1}번째 사진`}
              padding={2}
              isDisabled={isFull && order < 0}>
              <VStack gap={2}>
                <AspectRatio ratio={4 / 3}>
                  <img src={src} alt={`${i + 1}번째 사진`} style={fill} />
                </AspectRatio>
                <HStack gap={2} vAlign="center" hAlign="between">
                  <Text color="secondary">{i + 1}번째 컷</Text>
                  {order >= 0 && <Badge variant="red" label={`${order + 1}`} />}
                </HStack>
              </VStack>
            </SelectableCard>
          );
        })}
      </SelectableCardGroup>

      <HStack gap={3} hAlign="end" wrap="wrap">
        <Button variant="secondary" label="다시 찍기" onClick={onRetake} />
        <Button
          variant="primary"
          size="lg"
          label="콜라주 만들기"
          icon={<Icon icon={GiftIcon} />}
          isDisabled={picked.length !== PICK_COUNT}
          onClick={onNext}
        />
      </HStack>
    </VStack>
  );
}
