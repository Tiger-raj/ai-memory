import { HomeIcon } from "../icons/HomeIcon";
import { Logo } from "../icons/Logo";
import { LogOutIcon } from "../icons/LogoutIcon";
import { TwitterIcon } from "../icons/TwitterIcon";
import { YoutubeIcon } from "../icons/YoutubeIcon";
import { CrossIcon } from "../icons/CrossIcon";
import { SideBarItem } from "./SidebarItem";
import { LinkedInIcon } from "../icons/LinkedInIcon";
import { InstagramIcon } from "../icons/InstagramIcon";
import { PinterestIcon } from "../icons/PinterestIcon";
import { DocumentIcon } from "../icons/DocumentIcon";
import { LinkIcon } from "../icons/LinkIcon";

interface SidebarProps {
  onContentTypeChange: (contentType: string) => void;
  selectedType: string;
  collapsed: boolean;
  onToggle: () => void;
  onClose?: () => void;
}

export function Sidebar({ onContentTypeChange, selectedType, collapsed, onToggle, onClose }: SidebarProps) {
  return (
    <aside className="sidebar-panel" aria-label="Library sidebar">
      <div className="sidebar-header">
        <div className="sidebar-brand"><Logo /><span className="sidebar-label">Ai-Memory</span></div>
        <button type="button" onClick={onToggle} className="sidebar-toggle hidden md:inline-grid"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}
          aria-controls="library-sidebar-nav" title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          <span aria-hidden="true">{collapsed ? "›" : "‹"}</span>
        </button>
        {onClose && (
          <button type="button" aria-label="Close sidebar" onClick={onClose} className="sidebar-toggle md:hidden">
            <CrossIcon />
          </button>
        )}
      </div>
      <nav id="library-sidebar-nav" className="sidebar-nav" aria-label="Content filters">
          <SideBarItem text="Home" icon={<HomeIcon />} onClick={() => onContentTypeChange("home")} isSelected={selectedType === "home"} />
          <SideBarItem text="Documents" icon={<DocumentIcon />} onClick={() => onContentTypeChange("document")} isSelected={selectedType === "document"} />
          <SideBarItem text="YouTube" icon={<YoutubeIcon />} onClick={() => onContentTypeChange("youtube")} isSelected={selectedType === "youtube"} />
          <SideBarItem text="Twitter" icon={<TwitterIcon />} onClick={() => onContentTypeChange("twitter")} isSelected={selectedType === "twitter"} />
          <SideBarItem text="Pinterest" icon={<PinterestIcon />} onClick={() => onContentTypeChange("pinterest")} isSelected={selectedType === "pinterest"} />
          <SideBarItem text="LinkedIn" icon={<LinkedInIcon />} onClick={() => onContentTypeChange("linkedin")} isSelected={selectedType === "linkedin"} />
          <SideBarItem text="Instagram" icon={<InstagramIcon />} onClick={() => onContentTypeChange("instagram")} isSelected={selectedType === "instagram"} />
          <SideBarItem text="Links" icon={<LinkIcon />} onClick={() => onContentTypeChange("link")} isSelected={selectedType === "link"} />
      </nav>
      <div className="sidebar-footer">
        <SideBarItem
          text="Logout"
          icon={<LogOutIcon />}
          onClick={() => {
            localStorage.removeItem("token");
            window.location.href = "/signin";
          }}
        />
      </div>
    </aside>
  );
}
