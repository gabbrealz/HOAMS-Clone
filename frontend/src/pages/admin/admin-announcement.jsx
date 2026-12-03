import Sidebar from "#layouts/sidebar";
import DashboardHeader from "#layouts/dashboard-header";
import DashboardShell from "#layouts/dashboard-shell";
import { ADMIN_NAV } from "#features/dashboard";
import {
  AnnouncementBoard,
  AnnouncementDialogs,
  AnnouncementEditor,
  AnnouncementEllipsisMenu,
  FORM_STYLE,
  NewAnnouncementButton,
  useAnnouncementEditing,
  useAnnouncementHistory,
  useAnnouncementList,
} from "#features/announcements";
import { usePageTitle } from "#hooks/use-page-title";

// The announcement board for administrative staff and board members: the same board as
// residents see, plus creating, editing and deleting.
export default function AdminAnnouncement() {
  usePageTitle("Admin");
  const list = useAnnouncementList();
  const history = useAnnouncementHistory();

  const editing = useAnnouncementEditing({
    // A new announcement is the newest, so show it from the first page.
    onCreated: () => {
      list.showFirstPage();
      list.refresh();
    },
    onUpdated: () => list.refresh(),
    onDeleted: () => list.refresh(),
  });

  return (
    <DashboardShell sidebar={<Sidebar items={ADMIN_NAV} />}>
      <DashboardHeader
        title="Announcement"
        subtitle="Manage community announcements"
      />

      <AnnouncementBoard
        list={list}
        emptyText="There are no announcements yet. Create the first one."
        headerAction={<NewAnnouncementButton onClick={editing.startCreate} />}
        renderActions={(a) => (
          <AnnouncementEllipsisMenu
            title={a.title}
            onViewHistory={() => history.open(a)}
            onEdit={() => editing.startEdit(a.id)}
            onDelete={() => editing.requestDelete(a)}
          />
        )}
        replacement={
          FORM_STYLE === "page" && editing.editor ? (
            <AnnouncementEditor editing={editing} variant="page" />
          ) : null
        }
      />

      <AnnouncementDialogs editing={editing} history={history} />
    </DashboardShell>
  );
}
