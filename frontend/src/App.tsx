import { useCallback, useEffect, useState } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router';
import { Brand, BottomNav, LoadError } from './components/layout';
import { useRead } from './components/useRead';
import { setUnauthorizedHandler } from './lib/api';
import { checkSession } from './lib/auth';
import { todaySG } from './lib/dates';
import { Add } from './pages/Add';
import { Calendar } from './pages/Calendar';
import { Login } from './pages/Login';
import { ManualLibrary } from './pages/ManualLibrary';
import { Me } from './pages/Me';
import { RecipePage } from './pages/RecipePage';
import { Today } from './pages/Today';
import { Trends } from './pages/Trends';
import './styles/app.css';
import './styles/diary.css';
import './styles/recipes.css';
import './styles/insights.css';

export function App() {
  return (
    <BrowserRouter>
      <SessionRoutes />
    </BrowserRouter>
  );
}

function SessionRoutes() {
  const location = useLocation();
  const [sessionOverride, setSession] = useState<'authenticated' | 'expired' | 'signed-out'>();
  const session = useRead(checkSession);
  const signedIn = sessionOverride ? sessionOverride === 'authenticated' : session.data;
  useEffect(() => {
    setUnauthorizedHandler(() => setSession((current) => (current === 'signed-out' ? current : 'expired')));
    return () => setUnauthorizedHandler(() => {});
  }, []);

  if (signedIn === undefined) {
    return (
      <main className="app-frame standalone" id="main">
        <Brand />
        {session.error ? (
          <LoadError message={session.error} retry={session.reload} />
        ) : (
          <p className="ui-state ui-loading" role="status">
            正在检查登录状态…
          </p>
        )}
      </main>
    );
  }
  if (!signedIn) {
    if (location.pathname !== '/login') {
      const state =
        sessionOverride === 'signed-out' ? null : { returnTo: location.pathname + location.search };
      return <Navigate to="/login" replace state={state} />;
    }
    return <Login onLogin={() => setSession('authenticated')} />;
  }
  if (location.pathname === '/login') {
    const destination: unknown = location.state?.returnTo;
    const returnTo =
      typeof destination === 'string' &&
      /^\/(?:add|me(?:\/foods)?|calendar(?:\/\d{4}-\d{2})?|trends|recipes\/[\w-]+)?(?:\?|$)/.test(destination)
        ? destination
        : '/';
    return <Navigate to={returnTo} replace />;
  }
  return <DiaryRoutes onLogout={() => setSession('signed-out')} />;
}

function DiaryRoutes({ onLogout }: { onLogout: () => void }) {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const currentDay = todaySG();
  const date = diaryDate(params.get('date'), currentDay);
  const [lastDate, setLastDate] = useState(currentDay);
  const activeDate = location.pathname === '/' || location.pathname === '/add' ? date : lastDate;
  const todayLink = activeDate === currentDay ? '/' : '/?date=' + activeDate;
  const goToDay = useCallback(
    (nextDate: string, replace = false) => {
      setLastDate(nextDate);
      void navigate(nextDate === currentDay ? '/' : '/?date=' + nextDate, { replace });
    },
    [currentDay, navigate],
  );
  useEffect(() => setLastDate(activeDate), [activeDate]);

  return (
    <div className="app-frame diary-frame">
      <div className="diary-scroll" key={location.pathname}>
        <a className="skip-link" href="#main">
          跳到内容
        </a>
        <header className="app-header">
          <Brand />
        </header>
        <main className="app-main" id="main" tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Today date={date} currentDay={currentDay} onDate={goToDay} />} />
            <Route
              path="/add"
              element={
                <Add
                  key={location.search}
                  date={date}
                  mealParam={params.get('meal')}
                  foodId={params.get('food')}
                  recipeId={params.get('recipe')}
                  onDone={() => goToDay(date, true)}
                />
              }
            />
            <Route path="/me/foods" element={<ManualLibrary />} />
            <Route path="/me" element={<Me onLogout={onLogout} />} />
            <Route path="/recipes/new" element={<RecipePage key={location.search} />} />
            <Route path="/recipes/:id" element={<RecipePage />} />
            <Route path="/calendar/:month?" element={<Calendar today={currentDay} />} />
            <Route path="/trends" element={<Trends />} />
            <Route path="*" element={<Navigate to={todayLink} replace />} />
          </Routes>
        </main>
      </div>
      <BottomNav todayLink={todayLink} date={activeDate} />
    </div>
  );
}

function diaryDate(input: string | null, today: string) {
  if (!input || !/^\d{4}-\d{2}-\d{2}$/.test(input) || input > today) return today;
  const parsed = new Date(input + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === input ? input : today;
}
