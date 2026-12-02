import type { ReactElement } from "react";

interface SideBarItemProps {
  text: string;
  icon: ReactElement;
  onClick?: () => void;
  isSelected?: boolean;
}

export function SideBarItem({ text, icon, onClick, isSelected }: SideBarItemProps) {
  return (
    <button type="button" className="sidebar-item" aria-label={text} aria-current={isSelected ? "true" : undefined} onClick={onClick}>
      <span className="sidebar-item-icon" aria-hidden="true">{icon}</span>
      <span className="sidebar-label">{text}</span>
    </button>
  );
}
