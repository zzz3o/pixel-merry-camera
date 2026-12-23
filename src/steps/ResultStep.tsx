import {useEffect, useRef, useState, type CSSProperties} from 'react';
import QRCode from 'qrcode';
import {VStack} from '@astryxdesign/core/Layout';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {Center} from '@astryxdesign/core/Center';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Banner} from '@astryxdesign/core/Banner';
import {Spinner} from '@astryxdesign/core/Spinner';
import {DECOS, canvasToBlob, renderCollage, type DecoId, type LayoutId} from '../camera/collage';
import {DownloadIcon, GiftIcon} from '../camera/icons';

const previewCol: CSSProperties = {flexBasis: 560, flexGrow: 3, flexShrink: 1, minWidth: 0};
const controlsCol: CSSProperties = {flexBasis: 340, flexGrow: 1, flexShrink: 1, minWidth: 0};
const collageImg: CSSProperties = {
  display: 'block',
  maxWidth: '100%',
  maxHeight: '78vh',
  imageRendering: 'pixelated',
};
const qrImg: CSSProperties = {width: 240, height: 240, imageRendering: 'pixelated'};

// Static hosting (GitHub Pages) has no server to hold the photo for a QR code,
// so the collage is saved or shared straight from this device instead.
const IS_STATIC = import.meta.env.VITE_STATIC === '1';

type ShareState =
  | {kind: 'idle'}
  | {kind: 'uploading'}
  | {kind: 'ready'; url: string; qr: string; others: string[]; isPublic: boolean}
  | {kind: 'error'; message: string};

function stamp() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

export function ResultStep({
  layout,
  shots,
  onRestart,
  onRepick,
}: {
  layout: LayoutId;
  shots: string[];
  onRestart: () => void;
  onRepick: () => void;
}) {
  const [deco, setDeco] = useState<DecoId>('pine');
  const [title, setTitle] = useState('MERRY CHRISTMAS');
  const [hasDate, setHasDate] = useState(true);
  const [collage, setCollage] = useState<string | null>(null);
  const [share, setShare] = useState<ShareState>({kind: 'idle'});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Re-render the collage (and drop a stale QR) whenever the design changes.
  useEffect(() => {
    let cancelled = false;
    const id = window.setTimeout(() => {
      void renderCollage(shots, {layout, deco, title, hasDate}).then(c => {
        if (cancelled) return;
        canvasRef.current = c;
        setCollage(c.toDataURL('image/png'));
        setShare({kind: 'idle'});
      });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [shots, layout, deco, title, hasDate]);

  const download = () => {
    if (!collage) return;
    const a = document.createElement('a');
    a.href = collage;
    a.download = `pixel-merry-${stamp()}.png`;
    a.click();
  };

  const [shareNote, setShareNote] = useState<string | null>(null);
  const canShareFiles = (file: File) =>
    typeof navigator.canShare === 'function' && navigator.canShare({files: [file]});

  // Opens the system share sheet (iPad/Android: "이미지 저장" → photo album);
  // falls back to a plain download where file sharing isn't supported.
  const saveToDevice = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setShareNote(null);
    try {
      const blob = await canvasToBlob(canvas);
      const file = new File([blob], `pixel-merry-${stamp()}.png`, {type: 'image/png'});
      if (canShareFiles(file)) {
        await navigator.share({files: [file], title: '픽셀 메리 포토부스'});
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    download();
    setShareNote('공유 시트를 쓸 수 없는 브라우저라 PNG 파일로 내려받았어요.');
  };

  const makeQr = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setShare({kind: 'uploading'});
    try {
      const blob = await canvasToBlob(canvas);
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: {'Content-Type': 'image/png'},
        body: blob,
      });
      const data = (await res.json()) as {
        path?: string;
        publicUrl?: string | null;
        lanUrls?: string[];
        error?: string;
      };
      if (!res.ok || !data.path) throw new Error(data.error ?? '업로드에 실패했어요.');
      const lan = data.lanUrls ?? [];
      // A public tunnel URL opens from any network; LAN URLs need the same Wi-Fi.
      const isPublic = !!data.publicUrl;
      const url = data.publicUrl ?? lan[0] ?? new URL(data.path, window.location.origin).href;
      const qr = await QRCode.toDataURL(url, {
        margin: 2,
        scale: 8,
        errorCorrectionLevel: 'M',
        color: {dark: '#0c1f17', light: '#fbf6ea'},
      });
      setShare({kind: 'ready', url, qr, others: isPublic ? [] : lan.slice(1), isPublic});
    } catch (err) {
      setShare({
        kind: 'error',
        message:
          err instanceof Error && err.message !== 'Failed to fetch'
            ? err.message
            : '이 컴퓨터의 카메라 서버에 연결하지 못했어요. npm run dev 로 연 주소에서 다시 시도해 주세요.',
      });
    }
  };

  const isLocalhostOnly =
    share.kind === 'ready' && /\/\/(localhost|127\.0\.0\.1)/.test(share.url);

  return (
    <HStack gap={6} wrap="wrap" vAlign="start">
      <StackItem style={previewCol}>
        <Card padding={4} variant="muted">
          <Center minHeight={360}>
            {collage ? (
              <img src={collage} alt="완성된 픽셀 크리스마스 콜라주" style={collageImg} />
            ) : (
              <Spinner size="xl" label="콜라주를 그리는 중…" />
            )}
          </Center>
        </Card>
      </StackItem>

      <StackItem style={controlsCol}>
        <VStack gap={5}>
          <Card padding={5}>
            <VStack gap={5}>
              <HStack gap={2} vAlign="center">
                <Icon icon={GiftIcon} color="warning" />
                <Heading level={2}>완성!</Heading>
              </HStack>

              <VStack gap={2}>
                <Text type="label">카드 꾸미기</Text>
                <SegmentedControl label="카드 꾸미기" value={deco} onChange={v => setDeco(v as DecoId)} layout="fill" size="sm">
                  {DECOS.map(d => (
                    <SegmentedControlItem key={d.id} value={d.id} label={d.label} />
                  ))}
                </SegmentedControl>
              </VStack>

              <TextInput
                label="카드 문구"
                value={title}
                onChange={v => setTitle(v.slice(0, 24))}
                placeholder="MERRY CHRISTMAS"
                description="최대 24자 · 한글도 돼요"
              />
              <Switch label="날짜 넣기" value={hasDate} onChange={setHasDate} labelSpacing="spread" labelPosition="start" />

              {IS_STATIC ? (
              <VStack gap={2}>
                <Button
                  variant="primary"
                  size="lg"
                  label="사진 앨범에 저장 · 공유"
                  width="100%"
                  icon={<Icon icon={DownloadIcon} />}
                  isDisabled={!collage}
                  onClick={() => void saveToDevice()}
                />
                <Button
                  variant="secondary"
                  label="PNG 파일로 내려받기"
                  width="100%"
                  isDisabled={!collage}
                  onClick={download}
                />
              </VStack>
              ) : (
              <VStack gap={2}>
                <Button
                  variant="primary"
                  size="lg"
                  label="QR로 휴대폰에 저장"
                  width="100%"
                  isLoading={share.kind === 'uploading'}
                  isDisabled={!collage}
                  onClick={() => void makeQr()}
                />
                <Button
                  variant="secondary"
                  label="이 컴퓨터에 PNG 저장"
                  width="100%"
                  icon={<Icon icon={DownloadIcon} />}
                  isDisabled={!collage}
                  onClick={download}
                />
              </VStack>
              )}
            </VStack>
          </Card>

          {IS_STATIC && (
            <Banner
              status="info"
              title="사진은 이 기기 안에서만 만들어져요"
              description={shareNote ?? '‘사진 앨범에 저장’을 누르고 공유 메뉴에서 ‘이미지 저장’을 고르세요. 사진은 어떤 서버에도 올라가지 않아요.'}
            />
          )}

          {share.kind === 'ready' && (
            <Card padding={5}>
              <VStack gap={4} hAlign="center">
                <Heading level={3}>휴대폰 카메라로 스캔하세요</Heading>
                <img src={share.qr} alt="사진 저장 페이지로 가는 QR 코드" style={qrImg} />
                <Text color="secondary" wordBreak="break-all" justify="center">
                  {share.url}
                </Text>
                {share.others.length > 0 && (
                  <Text color="secondary" justify="center">
                    안 열리면 다른 주소: {share.others.join(', ')}
                  </Text>
                )}
              </VStack>
            </Card>
          )}
          {share.kind === 'ready' && share.isPublic && (
            <Banner
              status="success"
              title="어떤 네트워크에서든 열려요"
              description="휴대폰이 LTE/5G여도 괜찮아요. 이 컴퓨터와 서버가 켜져 있는 동안 열려요. 열린 페이지에서 ‘사진 저장하기’를 누르거나 사진을 길게 눌러 저장해요."
            />
          )}
          {share.kind === 'ready' && !share.isPublic && (
            <Banner
              status={isLocalhostOnly ? 'warning' : 'info'}
              title={isLocalhostOnly ? '이 컴퓨터의 네트워크 주소를 찾지 못했어요' : '휴대폰과 컴퓨터가 같은 Wi-Fi여야 해요'}
              description={
                isLocalhostOnly
                  ? '컴퓨터가 Wi-Fi나 유선 네트워크에 연결돼 있는지 확인해 주세요.'
                  : '안 열리면 Windows 방화벽이 Node.js를 막고 있는지 확인해 주세요(개인 네트워크 허용). 열린 페이지에서 ‘사진 저장하기’를 누르거나 사진을 길게 눌러 저장해요.'
              }
            />
          )}
          {share.kind === 'error' && <Banner status="error" title="QR을 만들지 못했어요" description={share.message} />}

          <HStack gap={3} wrap="wrap">
            <Button variant="ghost" label="사진 다시 고르기" onClick={onRepick} />
            <Button variant="ghost" label="처음부터 다시" onClick={onRestart} />
          </HStack>
        </VStack>
      </StackItem>
    </HStack>
  );
}
