import { NoteBoard } from "../components/NoteBoard";
import "./library.css";
import { DocumentIcon } from "../icons/DocumentIcon";
import { ThemeToggle } from "../components/ThemeToggle";
import { useState, useEffect } from "react";
import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { CreateContentModel } from "../components/CreateContentModel";
import { DeleteConfirmationModal } from "../components/DeleteConfirmationModal";
import { ShareMemoryModal } from "../components/ShareMemoryModal";
import { QueryModal } from "../components/QueryModal";
import { EditContentModal } from "../components/EditContentModal";
import { PlusIcon } from "../icons/PlusIcon";
import { ShareIcon } from "../icons/ShareIcon";
import { SidebarIcon } from "../icons/SidebarIcon";
import { QueryIcon } from "../icons/QueryIcon";
import { Sidebar } from "../components/Sidebar";
import { useContent, matchesSearch } from "../hooks/useContent";
import axios from "axios";
import { BACKEND_URL } from "../config";
import { Footer } from "../components/Footer";
import { UserProfile } from "../components/UserProfile";
import { useNavigate } from "react-router-dom";

export function Dashboard() {
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [queryModalOpen, setQueryModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [selectedContentType, setSelectedContentType] = useState<string>("home");
  const [contentToDelete, setContentToDelete] = useState<{ id: string; title: string } | null>(null);
  const [contentToEdit, setContentToEdit] = useState<{
    _id: string;
    title: string;
    link: string;
    type: string;
    description?: string;
  } | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem("ai-memory-sidebar") === "collapsed");
  function toggleSidebar() {
    const collapsed = !sidebarCollapsed;
    setSidebarCollapsed(collapsed);
    localStorage.setItem("ai-memory-sidebar", collapsed ? "collapsed" : "expanded");
  }
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareModalLoading, setShareModalLoading] = useState(false);
  const [search, setSearch] = useState("");
  const { content: library, fetchContent } = useContent();

  // Check if memory is already shared on component mount
  useEffect(() => {
    checkSharingStatus();
  }, []);

  const checkSharingStatus = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/v1/brain/share`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      if (response.data.hash) {
        setShareUrl(`${window.location.origin}/brain/${response.data.hash}`);
      } else {
        setShareUrl(null);
      }
    } catch (error) {
      console.error("Error checking sharing status:", error);
      setShareUrl(null);
    }
  };

  const handleEnableSharing = async () => {
    setShareLoading(true);
    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/v1/brain/share`,
        { share: true },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );
      const hash = response.data.hash || response.data.shareLink;
      const newShareUrl = `${window.location.origin}/brain/${hash}`;
      setShareUrl(newShareUrl);
    } catch (error) {
      console.error("Error enabling sharing:", error);
      alert("Failed to enable sharing. Please try again.");
    } finally {
      setShareLoading(false);
    }
  };

  const handleDisableSharing = async () => {
    setShareLoading(true);
    try {
      await axios.post(
        `${BACKEND_URL}/api/v1/brain/share`,
        { share: false },
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );
      setShareUrl(null);
    } catch (error) {
      console.error("Error disabling sharing:", error);
      alert("Failed to disable sharing. Please try again.");
    } finally {
      setShareLoading(false);
    }
  };

  const handleContentTypeChange = (contentType: string) => {
    setSelectedContentType(contentType);
    // Close mobile menu when content type changes
    setMobileMenuOpen(false);
  };

  const handleDeleteClick = (id: string, title: string) => {
    setContentToDelete({ id, title });
    setDeleteModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!contentToDelete) return;

    try {
      await axios.delete(`${BACKEND_URL}/api/v1/content`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        data: {
          contentId: contentToDelete.id,
        },
      });

      // Refresh content after successful deletion
      fetchContent();

      // Close modal and reset state
      setDeleteModalOpen(false);
      setContentToDelete(null);

      console.log("Content deleted successfully");
    } catch (error) {
      console.error("Error deleting content:", error);
      alert("Failed to delete content. Please try again.");
    }
  };

  const handleDeleteCancel = () => {
    setDeleteModalOpen(false);
    setContentToDelete(null);
  };

  const handleShareModalOpen = async () => {
    setShareModalOpen(true);
    setShareModalLoading(true);
    // Check sharing status every time the modal opens
    await checkSharingStatus();
    setShareModalLoading(false);
  };

  const handleEditClick = (content: { _id: string; title: string; link: string; type: string; description?: string }) => {
    setContentToEdit(content);
    setEditModalOpen(true);
  };

  const handleSignout = () => {
    navigate("/signin", { replace: true });
  };

  const getEmptyStateContent = () => {
    switch (selectedContentType) {
      case "home":
        return {
          title: "Your memory is empty",
          description: "Start building your digital memory by adding your first piece of content. Save videos, documents, links, and more!",
          buttonText: "Add your first content",
        };
      case "document":
        return {
          title: "No documents in your memory",
          description: "Add your important documents, notes, and text content to keep them organized and easily accessible.",
          buttonText: "Add your first document",
        };
      case "youtube":
        return {
          title: "No YouTube videos in your memory",
          description: "Save YouTube videos you want to remember. Create your own curated collection of educational and entertaining content.",
          buttonText: "Add your first video",
        };
      case "twitter":
        return {
          title: "No Twitter posts in your memory",
          description: "Save interesting tweets and Twitter threads that you want to reference later.",
          buttonText: "Add your first tweet",
        };
      case "pinterest":
        return {
          title: "No Pinterest content in your memory",
          description: "Save Pinterest pins and boards that inspire you or contain useful information.",
          buttonText: "Add your first pin",
        };
      case "linkedin":
        return {
          title: "No LinkedIn content in your memory",
          description: "Save professional LinkedIn posts, articles, and connections that matter to your career.",
          buttonText: "Add your first LinkedIn post",
        };
      case "instagram":
        return {
          title: "No Instagram content in your memory",
          description: "Save Instagram posts, reels, and stories that you want to keep for inspiration or reference.",
          buttonText: "Add your first Instagram post",
        };
      case "link":
        return {
          title: "No links in your memory",
          description: "Save useful websites, articles, and resources. Build your personal collection of valuable links.",
          buttonText: "Add your first link",
        };
      default:
        return {
          title: "Your memory is empty",
          description: "Start building your digital memory by adding your first piece of content. Save videos, documents, links, and more!",
          buttonText: "Add your first content",
        };
    }
  };

  const content = library.filter(item => (selectedContentType === "home" || item.type === selectedContentType) && matchesSearch(item, search));
  const emptyStateContent = getEmptyStateContent();

  return (
    <div className="library-ui dashboard-shell relative" data-sidebar-collapsed={sidebarCollapsed}>
      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && <div className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden" onClick={() => setMobileMenuOpen(false)} />}

      {/* Sidebar - Hidden on small screens, overlay on mobile when open */}
      <div className={`${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"} md:translate-x-0 transition-transform duration-300 ease-in-out fixed inset-y-0 left-0 z-50 md:z-30 dashboard-sidebar`} data-mobile-open={mobileMenuOpen}>
        <Sidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar} onContentTypeChange={handleContentTypeChange} selectedType={selectedContentType} onClose={() => setMobileMenuOpen(false)} />
      </div>

      {/* Main content area */}
      <div className={`dashboard-main library-workspace min-h-screen ${mobileMenuOpen ? "blur-sm md:blur-none" : ""} flex flex-col`}>
        {/* Mobile header with menu button */}
        <div className="md:hidden bg-white shadow-sm p-4 flex items-center justify-between">
          <button type="button" aria-label="Open sidebar" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(true)} className="text-gray-700 hover:text-gray-900 transition-colors">
            <SidebarIcon />
          </button>
          <h1 className="text-lg font-semibold text-gray-800">Ai-Memory</h1>
          <div className="w-6"></div> {/* Spacer for center alignment */}
        </div>

        {/* Main content */}
        <div className="library-dashboard flex-1 min-w-0">
          <CreateContentModel
            open={modalOpen}
            onClose={() => {
              setModalOpen(false);
              fetchContent();
            }}
          />

          <EditContentModal
            open={editModalOpen}
            onClose={() => {
              setEditModalOpen(false);
              setContentToEdit(null);
              fetchContent();
            }}
            content={contentToEdit}
          />

          <DeleteConfirmationModal open={deleteModalOpen} onClose={handleDeleteCancel} onConfirm={handleDeleteConfirm} title={contentToDelete?.title || ""} />

          <ShareMemoryModal open={shareModalOpen} onClose={() => setShareModalOpen(false)} shareUrl={shareUrl} onEnableSharing={handleEnableSharing} onDisableSharing={handleDisableSharing} isLoading={shareLoading} isModalLoading={shareModalLoading} />

          <QueryModal open={queryModalOpen} onClose={() => setQueryModalOpen(false)} />

          <header className="library-toolbar">
            <Button startIcon={<DocumentIcon />} variant="secondary" size="md" text="Collections" onClick={() => navigate("/collections")} />
            <Button startIcon={<QueryIcon />} variant="primary" size="md" text="Ask AI" onClick={() => setQueryModalOpen(true)} />
            <Button startIcon={<PlusIcon />} variant="primary" size="md" text="Add content" onClick={() => setModalOpen(true)} />
            <Button startIcon={<ShareIcon />} variant="secondary" size="md" text="Share memory" onClick={handleShareModalOpen} />
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <UserProfile onSignout={handleSignout} />
            </div>
          </header>

          <div className="library-heading"><h1>Your library</h1><p className="collection-muted">{content.length} {content.length === 1 ? "item" : "items"}</p></div>
          <div className="library-panel">
            <input type="search" aria-label="Search library" placeholder="Search titles, notes, or domains" className="library-field mb-4" value={search} onChange={e => setSearch(e.target.value)} />
            {search && !content.length ? <p>No matching items.</p> : content.length > 0 ? (
              <NoteBoard notes={content} allIds={library.map(item => item._id)} renderNote={({ _id, title, link, type, description }, handle) => (
                <Card _id={_id} title={title} link={link} type={type} description={description} reorderHandle={handle} onDelete={handleDeleteClick} onEdit={handleEditClick} />
              )} />
            ) : (
              // Dynamic Empty State
              <div className="flex flex-col items-center justify-center h-full py-16">
                <div className="text-gray-300 mb-6">
                  <svg className="w-24 h-24 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-gray-600 mb-2">{emptyStateContent.title}</h3>
                <p className="text-gray-500 text-center mb-6 max-w-sm">{emptyStateContent.description}</p>
                <Button startIcon={<PlusIcon />} variant="primary" size="md" text={emptyStateContent.buttonText} onClick={() => setModalOpen(true)} />
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <Footer />
      </div>
    </div>
  );
}
