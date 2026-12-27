import { For } from "ags"
import { Gtk } from "ags/gtk3"
import { focusWorkspace, workspaces } from "../lib/sway"
import { closePopup } from "../lib/popup"

export default function Workspace() {
  return (
    <box class="workspaces" spacing={2} valign={Gtk.Align.CENTER}>
      <For each={workspaces}>
        {(workspace) => (
          <button
            class={workspaces((items) =>
              items.find((item) => item.num === workspace.num)?.focused
                ? "workspace focused"
                : "workspace"
            )}
            tooltipText={`Workspace ${workspace.num}`}
            onClicked={() => {
              closePopup()
              focusWorkspace(workspace.num)
            }}
          >
            <label label={`${workspace.num}`} />
          </button>
        )}
      </For>
    </box>
  )
}
