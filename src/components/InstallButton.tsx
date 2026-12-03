import { useEffect, useState, type ReactNode } from 'react';
import { getInstallState, promptInstall, subscribeInstall, type InstallPlatform, type InstallState } from '../domain/install';
import { AppIcon } from '../art/Brand';
import Dialog from './Dialog';
import ui from './ui.module.css';
import styles from './InstallButton.module.css';

const GUIDE: Record<InstallPlatform, { title: string; steps: ReactNode[]; supported: boolean }> = {
  ios: {
    title: 'iPhone·iPad에 설치하기',
    supported: true,
    steps: ['Safari 아래(또는 위)의 공유 버튼을 눌러요.', '목록에서 ‘홈 화면에 추가’를 골라요.', '오른쪽 위 ‘추가’를 누르면 홈 화면에 Spellary가 생겨요.'],
  },
  'ios-other': {
    title: 'iPhone·iPad에 설치하기',
    supported: true,
    steps: ['이 주소를 Safari에서 열어 주세요. 지금 브라우저에서는 설치 메뉴가 없을 수 있어요.', 'Safari의 공유 버튼을 눌러요.', '‘홈 화면에 추가’를 고른 뒤 ‘추가’를 눌러요.'],
  },
  android: {
    title: 'Android에 설치하기',
    supported: true,
    steps: ['브라우저 오른쪽 위의 메뉴(점 세 개)를 눌러요.', '‘앱 설치’ 또는 ‘홈 화면에 추가’를 골라요.', '안내에 따라 ‘설치’를 누르면 앱 목록에 Spellary가 생겨요.'],
  },
  chromium: {
    title: '컴퓨터에 설치하기 (Chrome·Edge)',
    supported: true,
    steps: ['주소창 오른쪽의 설치 아이콘을 눌러요.', '아이콘이 없다면 브라우저 메뉴에서 ‘앱 설치’ 또는 ‘이 사이트를 앱으로 설치’를 골라요.', '‘설치’를 누르면 Spellary가 따로 열리는 창으로 실행돼요.'],
  },
  'safari-mac': {
    title: 'Mac에 설치하기 (Safari)',
    supported: true,
    steps: ['화면 위 메뉴 막대에서 ‘파일’을 열어요.', '‘Dock에 추가’를 골라요.', '‘추가’를 누르면 Dock에서 Spellary를 바로 열 수 있어요.'],
  },
  firefox: {
    title: '이 브라우저는 앱 설치를 지원하지 않아요',
    supported: false,
    steps: ['Firefox에서는 웹 앱 설치를 할 수 없어요.', '설치하려면 Chrome, Edge 또는 Safari에서 이 주소를 열어 주세요.', '설치하지 않고 지금처럼 웹에서 써도 모든 기능을 쓸 수 있어요.'],
  },
  other: {
    title: '이 브라우저는 앱 설치를 지원하지 않을 수 있어요',
    supported: false,
    steps: ['설치하려면 Chrome, Edge 또는 Safari에서 이 주소를 열어 주세요.', '설치하지 않고 지금처럼 웹에서 써도 모든 기능을 쓸 수 있어요.'],
  },
};

/** Fixed corner button: native install prompt when available, otherwise a platform guide. Hidden when installed. */
export default function InstallButton() {
  const [state, setState] = useState<InstallState>(() => getInstallState());
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    setState(getInstallState());
    const unsubscribe = subscribeInstall(setState);
    return () => {
      unsubscribe();
    };
  }, []);

  if (state.installed) {
    return (
      <p className={ui.srOnly} aria-live="polite">
        {status}
      </p>
    );
  }

  const onClick = async () => {
    setStatus('');
    if (!state.canPrompt) {
      setOpen(true);
      return;
    }
    setBusy(true);
    const result = await promptInstall();
    setBusy(false);
    if (result === 'accepted') setStatus('Spellary를 앱으로 설치했어요.');
    else if (result === 'dismissed') setStatus('설치를 취소했어요. 언제든 다시 설치할 수 있어요.');
    else setOpen(true);
  };

  const guide = GUIDE[state.platform];

  return (
    <>
      <button type="button" className={styles.install} onClick={onClick} disabled={busy} aria-haspopup={state.canPrompt ? undefined : 'dialog'}>
        <AppIcon size={28} className={styles.icon} />
        <span className={styles.label}>앱으로 다운받기</span>
      </button>
      <p className={ui.srOnly} aria-live="polite">
        {status}
      </p>
      <Dialog
        open={open}
        title={guide.title}
        onClose={() => setOpen(false)}
        actions={
          <button type="button" className={`${ui.btn} ${ui.primary}`} onClick={() => setOpen(false)} autoFocus>
            확인
          </button>
        }
      >
        <ol className={styles.steps}>
          {guide.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
        <p className={styles.note}>
          {guide.supported ? '설치해도 ' : ''}마법서와 편지는 이 기기의 브라우저 저장소에만 있고, 서버로 보내지 않아요.
        </p>
      </Dialog>
    </>
  );
}
