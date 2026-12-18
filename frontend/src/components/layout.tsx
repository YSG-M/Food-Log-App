import { CalendarDays, ChartNoAxesCombined, House, Plus, Soup, UserRound } from 'lucide-react';
import { NavLink } from 'react-router';

export function Brand() {
  return (
    <div className="brand">
      <Soup size={32} />
      <span>每日食记</span>
    </div>
  );
}

export function BottomNav({ todayLink, date }: { todayLink: string; date: string }) {
  return (
    <nav className="diary-nav" aria-label="主导航">
      <NavLink to={todayLink} end>
        <House size={20} />
        今天
      </NavLink>
      <NavLink to="/calendar">
        <CalendarDays size={20} />
        日历
      </NavLink>
      <NavLink to={'/add?date=' + date} className="nav-add" aria-label="添加食物" data-action="add-food">
        <span>
          <Plus size={26} />
        </span>
      </NavLink>
      <NavLink to="/trends">
        <ChartNoAxesCombined size={20} />
        趋势
      </NavLink>
      <NavLink to="/me">
        <UserRound size={20} />
        我的
      </NavLink>
    </nav>
  );
}

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="ui-state ui-state--error">
      <p role="alert">{message}</p>
      <button className="ui-button" onClick={retry}>
        重试
      </button>
    </div>
  );
}
