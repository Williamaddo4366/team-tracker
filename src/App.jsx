import { useState, useEffect, useCallback } from "react";
import { db } from "./firebase";
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";

const MEMBERS = [
  { name: "William", role: "Team Lead" },
  { name: "Emmanuella", role: "Social Media Manager" },
  { name: "Evans", role: "Videographer & Editor" },
  { name: "Michael", role: "Graphic Designer" },
];

const CATEGORIES = ["Social", "Video", "Design", "Other"];
const PRIORITIES = ["High", "Medium", "Low"];
const STATUSES = ["To do", "In progress", "Done"];

const PRIORITY_COLOR = { High: "red", Medium: "amber", Low: "gray" };
const CATEGORY_COLOR = { Social: "pink", Video: "purple", Design: "teal", Other: "gray" };

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDateShort(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function isOverdue(task) {
  if (!task.dueDate || task.status === "Done") return false;
  return task.dueDate < todayStr();
}

function isDueToday(task) {
  if (!task.dueDate || task.status === "Done") return false;
  return task.dueDate === todayStr();
}

const LOCAL_USER_KEY = "team-tracker:user";

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => localStorage.getItem(LOCAL_USER_KEY) || null);
  const [tasks, setTasks] = useState([]);
  const [standups, setStandups] = useState([]);
  const [comments, setComments] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState("standup");
  const [activeTask, setActiveTask] = useState(null);
  const [showNewTask, setShowNewTask] = useState(false);
  const [filterMember, setFilterMember] = useState("All");
  const [filterCategory, setFilterCategory] = useState("All");

  // Real-time listeners
  useEffect(() => {
    const unsubTasks = onSnapshot(query(collection(db, "tasks"), orderBy("createdAt", "asc")), (snap) => {
      setTasks(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoaded(true);
    });
    const unsubStandups = onSnapshot(collection(db, "standups"), (snap) => {
      setStandups(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    const unsubComments = onSnapshot(collection(db, "comments"), (snap) => {
      const grouped = {};
      snap.docs.forEach((d) => {
        const c = { id: d.id, ...d.data() };
        if (!grouped[c.taskId]) grouped[c.taskId] = [];
        grouped[c.taskId].push(c);
      });
      setComments(grouped);
    });
    return () => {
      unsubTasks();
      unsubStandups();
      unsubComments();
    };
  }, []);

  const saveTask = useCallback(async (task) => {
    await setDoc(doc(db, "tasks", task.id), task);
  }, []);

  const deleteTask = useCallback(async (id) => {
    await deleteDoc(doc(db, "tasks", id));
  }, []);

  const saveStandup = useCallback(async (entry) => {
    await setDoc(doc(db, "standups", entry.id), entry);
  }, []);

  const addComment = useCallback(async (comment) => {
    await setDoc(doc(db, "comments", comment.id), comment);
  }, []);

  const selectUser = (name) => {
    setCurrentUser(name);
    localStorage.setItem(LOCAL_USER_KEY, name);
  };

  const switchUser = () => {
    setCurrentUser(null);
    localStorage.removeItem(LOCAL_USER_KEY);
  };

  if (!currentUser) {
    return <NamePicker onSelect={selectUser} />;
  }

  if (!loaded) {
    return (
      <div style={{ padding: "2rem", textAlign: "center", color: "var(--color-text-secondary)" }}>
        Loading...
      </div>
    );
  }

  const me = MEMBERS.find((m) => m.name === currentUser);
  const todaysStandups = standups.filter((s) => s.date === todayStr());
  const overdueCount = tasks.filter(isOverdue).length;
  const dueTodayCount = tasks.filter(isDueToday).length;

  return (
    <div style={{ fontFamily: "var(--font-sans)", maxWidth: "100%" }}>
      <Header
        me={me}
        view={view}
        setView={setView}
        onSwitch={switchUser}
        overdueCount={overdueCount}
        dueTodayCount={dueTodayCount}
      />

      <div style={{ padding: "0 4px" }}>
        {view === "standup" && (
          <StandupView
            currentUser={currentUser}
            standups={standups}
            todaysStandups={todaysStandups}
            saveStandup={saveStandup}
          />
        )}

        {view === "board" && (
          <BoardView
            tasks={tasks}
            saveTask={saveTask}
            onOpenTask={setActiveTask}
            onNewTask={() => setShowNewTask(true)}
            filterMember={filterMember}
            setFilterMember={setFilterMember}
            filterCategory={filterCategory}
            setFilterCategory={setFilterCategory}
          />
        )}

        {view === "dashboard" && (
          <DashboardView tasks={tasks} standups={standups} todaysStandups={todaysStandups} />
        )}
      </div>

      {showNewTask && (
        <TaskModal
          currentUser={currentUser}
          onClose={() => setShowNewTask(false)}
          onSave={async (task) => {
            await saveTask(task);
            setShowNewTask(false);
          }}
        />
      )}

      {activeTask && (
        <TaskDetailModal
          task={tasks.find((t) => t.id === activeTask)}
          currentUser={currentUser}
          comments={comments[activeTask] || []}
          onClose={() => setActiveTask(null)}
          onUpdateTask={saveTask}
          onDeleteTask={async (id) => {
            await deleteTask(id);
            setActiveTask(null);
          }}
          onAddComment={async (text, fileUrl, fileName) => {
            await addComment({
              id: uid(),
              taskId: activeTask,
              author: currentUser,
              text,
              fileUrl,
              fileName,
              createdAt: new Date().toISOString(),
            });
          }}
        />
      )}
    </div>
  );
}

function NamePicker({ onSelect }) {
  return (
    <div style={{ padding: "2rem 1rem", maxWidth: 420, margin: "0 auto" }}>
      <h2 style={{ marginBottom: 4 }}>Who's logging in?</h2>
      <p style={{ color: "var(--color-text-secondary)", marginTop: 0, marginBottom: 24 }}>
        Pick your name to see your tasks and log your day.
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {MEMBERS.map((m) => (
          <button
            key={m.name}
            onClick={() => onSelect(m.name)}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              padding: "14px 16px",
              borderRadius: "var(--border-radius-lg)",
              border: "1px solid var(--color-border-tertiary)",
              background: "var(--color-background-primary)",
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            <span style={{ fontSize: 16, fontWeight: 500, color: "var(--color-text-primary)" }}>{m.name}</span>
            <span style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{m.role}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Header({ me, view, setView, onSwitch, overdueCount, dueTodayCount }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        padding: "12px 4px 16px",
        borderBottom: "1px solid var(--color-border-tertiary)",
        marginBottom: 16,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 500 }}>{me.name}</div>
          <div style={{ fontSize: 13, color: "var(--color-text-secondary)" }}>{me.role}</div>
        </div>
        <button
          onClick={onSwitch}
          style={{
            fontSize: 13,
            color: "var(--color-text-secondary)",
            background: "none",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 4,
          }}
        >
          <i className="ti ti-switch-horizontal" style={{ fontSize: 15 }} aria-hidden="true"></i>
          Switch
        </button>
      </div>

      {(overdueCount > 0 || dueTodayCount > 0) && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {overdueCount > 0 && (
            <span
              style={{
                fontSize: 12,
                padding: "4px 10px",
                borderRadius: 999,
                background: "var(--color-background-danger)",
                color: "var(--color-text-danger)",
              }}
            >
              {overdueCount} overdue
            </span>
          )}
          {dueTodayCount > 0 && (
            <span
              style={{
                fontSize: 12,
                padding: "4px 10px",
                borderRadius: 999,
                background: "var(--color-background-warning)",
                color: "var(--color-text-warning)",
              }}
            >
              {dueTodayCount} due today
            </span>
          )}
        </div>
      )}

      <div style={{ display: "flex", gap: 4, background: "var(--color-background-secondary)", borderRadius: "var(--border-radius-lg)", padding: 4 }}>
        {[
          { id: "standup", label: "Standup", icon: "ti-sun" },
          { id: "board", label: "Tasks", icon: "ti-layout-kanban" },
          { id: "dashboard", label: "Dashboard", icon: "ti-chart-bar" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setView(t.id)}
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              fontSize: 14,
              padding: "8px 0",
              borderRadius: "var(--border-radius-md)",
              border: "none",
              cursor: "pointer",
              background: view === t.id ? "var(--color-background-primary)" : "transparent",
              color: view === t.id ? "var(--color-text-primary)" : "var(--color-text-secondary)",
              fontWeight: view === t.id ? 500 : 400,
            }}
          >
            <i className={`ti ${t.icon}`} style={{ fontSize: 16 }} aria-hidden="true"></i>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function StandupView({ currentUser, standups, todaysStandups, saveStandup }) {
  const myEntry = todaysStandups.find((s) => s.member === currentUser);
  const [editing, setEditing] = useState(!myEntry);
  const [yesterday, setYesterday] = useState(myEntry?.yesterday || "");
  const [today, setToday] = useState(myEntry?.today || "");
  const [blockers, setBlockers] = useState(myEntry?.blockers || "");

  useEffect(() => {
    if (myEntry) {
      setYesterday(myEntry.yesterday || "");
      setToday(myEntry.today || "");
      setBlockers(myEntry.blockers || "");
    }
  }, [myEntry?.id]);

  const submit = async () => {
    if (!today.trim()) return;
    const entry = {
      id: myEntry?.id || uid(),
      member: currentUser,
      date: todayStr(),
      yesterday: yesterday.trim(),
      today: today.trim(),
      blockers: blockers.trim(),
      loggedAt: new Date().toISOString(),
    };
    await saveStandup(entry);
    setEditing(false);
  };

  const othersToday = todaysStandups.filter((s) => s.member !== currentUser);
  const missing = MEMBERS.filter((m) => !todaysStandups.some((s) => s.member === m.name));

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Today's plan</h3>
        <p style={{ margin: 0, fontSize: 13, color: "var(--color-text-secondary)" }}>
          {new Date().toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </div>

      {!editing && myEntry ? (
        <div
          style={{
            border: "1px solid var(--color-border-tertiary)",
            borderRadius: "var(--border-radius-lg)",
            padding: 16,
            marginBottom: 20,
            background: "var(--color-background-secondary)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
            <span style={{ fontWeight: 500 }}>Your log</span>
            <span style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>
              Logged at {formatTime(myEntry.loggedAt)}
            </span>
          </div>
          {myEntry.yesterday && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>Yesterday</div>
              <div style={{ fontSize: 14 }}>{myEntry.yesterday}</div>
            </div>
          )}
          <div style={{ marginBottom: myEntry.blockers ? 8 : 0 }}>
            <div style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>Today</div>
            <div style={{ fontSize: 14 }}>{myEntry.today}</div>
          </div>
          {myEntry.blockers && (
            <div>
              <div style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>Blockers</div>
              <div style={{ fontSize: 14, color: "var(--color-text-danger)" }}>{myEntry.blockers}</div>
            </div>
          )}
          <button
            onClick={() => setEditing(true)}
            style={{
              marginTop: 12,
              fontSize: 13,
              background: "none",
              border: "none",
              color: "var(--color-text-info)",
              cursor: "pointer",
              padding: 0,
            }}
          >
            Edit log
          </button>
        </div>
      ) : (
        <div
          style={{
            border: "1px solid var(--color-border-tertiary)",
            borderRadius: "var(--border-radius-lg)",
            padding: 16,
            marginBottom: 20,
          }}
        >
          <Field label="Yesterday (optional)">
            <textarea
              value={yesterday}
              onChange={(e) => setYesterday(e.target.value)}
              placeholder="What you worked on yesterday"
              rows={2}
              style={inputStyle}
            />
          </Field>
          <Field label="Today">
            <textarea
              value={today}
              onChange={(e) => setToday(e.target.value)}
              placeholder="What you're working on today"
              rows={2}
              style={inputStyle}
              autoFocus
            />
          </Field>
          <Field label="Blockers (optional)">
            <textarea
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="Anything holding you up"
              rows={2}
              style={inputStyle}
            />
          </Field>
          <button onClick={submit} disabled={!today.trim()} style={primaryButtonStyle(!today.trim())}>
            Submit log
          </button>
        </div>
      )}

      <h3 style={{ fontSize: 16, marginBottom: 8 }}>
        Team today ({todaysStandups.length}/{MEMBERS.length})
      </h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {othersToday
          .slice()
          .sort((a, b) => new Date(a.loggedAt) - new Date(b.loggedAt))
          .map((s) => (
            <div
              key={s.id}
              style={{
                border: "1px solid var(--color-border-tertiary)",
                borderRadius: "var(--border-radius-lg)",
                padding: 14,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontWeight: 500, fontSize: 14 }}>{s.member}</span>
                <span style={{ fontSize: 12, color: "var(--color-text-tertiary)" }}>
                  Logged at {formatTime(s.loggedAt)}
                </span>
              </div>
              {s.yesterday && (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>Yesterday</div>
                  <div style={{ fontSize: 14 }}>{s.yesterday}</div>
                </div>
              )}
              <div style={{ marginBottom: s.blockers ? 6 : 0 }}>
                <div style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>Today</div>
                <div style={{ fontSize: 14 }}>{s.today}</div>
              </div>
              {s.blockers && (
                <div>
                  <div style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>Blockers</div>
                  <div style={{ fontSize: 14, color: "var(--color-text-danger)" }}>{s.blockers}</div>
                </div>
              )}
            </div>
          ))}
      </div>

      {missing.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginBottom: 6 }}>
            Haven't logged yet
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {missing.map((m) => (
              <span
                key={m.name}
                style={{
                  fontSize: 12,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: "var(--color-background-secondary)",
                  color: "var(--color-text-secondary)",
                }}
              >
                {m.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <label style={{ display: "block", fontSize: 12, color: "var(--color-text-secondary)", marginBottom: 4 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "8px 10px",
  fontSize: 14,
  borderRadius: "var(--border-radius-md)",
  border: "1px solid var(--color-border-tertiary)",
  background: "var(--color-background-primary)",
  color: "var(--color-text-primary)",
  fontFamily: "var(--font-sans)",
  resize: "vertical",
};

function primaryButtonStyle(disabled) {
  return {
    padding: "9px 16px",
    fontSize: 14,
    fontWeight: 500,
    borderRadius: "var(--border-radius-md)",
    border: "none",
    cursor: disabled ? "default" : "pointer",
    background: disabled ? "var(--color-background-secondary)" : "var(--color-text-info)",
    color: disabled ? "var(--color-text-tertiary)" : "white",
  };
}

function Badge({ children, ramp }) {
  return (
    <span
      className={`c-${ramp}`}
      style={{
        fontSize: 11,
        padding: "3px 8px",
        borderRadius: 999,
        fontWeight: 500,
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
      }}
    >
      {children}
    </span>
  );
}

function BoardView({ tasks, saveTask, onOpenTask, onNewTask, filterMember, setFilterMember, filterCategory, setFilterCategory }) {
  const filtered = tasks.filter(
    (t) =>
      (filterMember === "All" || t.assignee === filterMember) &&
      (filterCategory === "All" || t.category === filterCategory)
  );

  const updateStatus = async (task, newStatus) => {
    await saveTask({ ...task, status: newStatus, updatedAt: new Date().toISOString() });
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: 16 }}>Tasks</h3>
        <button onClick={onNewTask} style={{ ...primaryButtonStyle(false), display: "flex", alignItems: "center", gap: 6 }}>
          <i className="ti ti-plus" style={{ fontSize: 15 }} aria-hidden="true"></i>
          New task
        </button>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <select value={filterMember} onChange={(e) => setFilterMember(e.target.value)} style={selectStyle}>
          <option value="All">Everyone</option>
          {MEMBERS.map((m) => (
            <option key={m.name} value={m.name}>{m.name}</option>
          ))}
        </select>
        <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} style={selectStyle}>
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState onNewTask={onNewTask} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {STATUSES.map((status) => {
            const items = filtered.filter((t) => t.status === status);
            if (items.length === 0) return null;
            return (
              <div key={status}>
                <div style={{ fontSize: 12, fontWeight: 500, color: "var(--color-text-secondary)", marginBottom: 8 }}>
                  {status} · {items.length}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {items.map((t) => (
                    <TaskCard key={t.id} task={t} onOpen={() => onOpenTask(t.id)} onStatusChange={(s) => updateStatus(t, s)} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EmptyState({ onNewTask }) {
  return (
    <div
      style={{
        textAlign: "center",
        padding: "40px 20px",
        border: "1px dashed var(--color-border-secondary)",
        borderRadius: "var(--border-radius-lg)",
        color: "var(--color-text-secondary)",
      }}
    >
      <i className="ti ti-clipboard-list" style={{ fontSize: 28, marginBottom: 8, display: "block" }} aria-hidden="true"></i>
      <p style={{ margin: "0 0 12px", fontSize: 14 }}>No tasks yet. Create the first one to get the team moving.</p>
      <button onClick={onNewTask} style={primaryButtonStyle(false)}>Create task</button>
    </div>
  );
}

const selectStyle = {
  fontSize: 13,
  padding: "6px 10px",
  borderRadius: "var(--border-radius-md)",
  border: "1px solid var(--color-border-tertiary)",
  background: "var(--color-background-primary)",
  color: "var(--color-text-primary)",
  fontFamily: "var(--font-sans)",
};

function TaskCard({ task, onOpen, onStatusChange }) {
  const overdue = isOverdue(task);
  const dueToday = isDueToday(task);

  return (
    <div
      onClick={onOpen}
      style={{
        border: "1px solid var(--color-border-tertiary)",
        borderRadius: "var(--border-radius-lg)",
        padding: 12,
        cursor: "pointer",
        background: "var(--color-background-primary)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 14, fontWeight: 500 }}>{task.title}</span>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        <Badge ramp={CATEGORY_COLOR[task.category]}>{task.category}</Badge>
        <Badge ramp={PRIORITY_COLOR[task.priority]}>{task.priority}</Badge>
        {overdue && <Badge ramp="red">Overdue</Badge>}
        {dueToday && <Badge ramp="amber">Due today</Badge>}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>
          {task.assignee || "Unassigned"}{task.dueDate ? ` · Due ${formatDateShort(task.dueDate)}` : ""}
        </span>
        <select
          value={task.status}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onStatusChange(e.target.value)}
          style={{ ...selectStyle, fontSize: 12, padding: "4px 8px" }}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>
    </div>
  );
}

function TaskModal({ currentUser, onClose, onSave }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [assignee, setAssignee] = useState(currentUser);
  const [priority, setPriority] = useState("Medium");
  const [dueDate, setDueDate] = useState("");

  const submit = () => {
    if (!title.trim()) return;
    onSave({
      id: uid(),
      title: title.trim(),
      description: description.trim(),
      category,
      assignee,
      priority,
      status: "To do",
      dueDate,
      createdBy: currentUser,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <ModalShell onClose={onClose} title="New task">
      <Field label="Title">
        <input style={inputStyle} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Edit reel for product launch" autoFocus />
      </Field>
      <Field label="Description">
        <textarea style={inputStyle} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details, links, context" />
      </Field>
      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <Field label="Category">
            <select style={{ ...inputStyle, padding: "8px 10px" }} value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Priority">
            <select style={{ ...inputStyle, padding: "8px 10px" }} value={priority} onChange={(e) => setPriority(e.target.value)}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <Field label="Assignee">
            <select style={{ ...inputStyle, padding: "8px 10px" }} value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              {MEMBERS.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Due date">
            <input type="date" style={{ ...inputStyle, padding: "8px 10px" }} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
      </div>
      <button onClick={submit} disabled={!title.trim()} style={{ ...primaryButtonStyle(!title.trim()), width: "100%", marginTop: 8 }}>
        Create task
      </button>
    </ModalShell>
  );
}

function TaskDetailModal({ task, currentUser, comments, onClose, onUpdateTask, onDeleteTask, onAddComment }) {
  const [commentText, setCommentText] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!task) return null;

  const submitComment = () => {
    if (!commentText.trim()) return;
    onAddComment(commentText.trim(), fileUrl.trim() || null, fileUrl.trim() ? fileUrl.trim().split("/").pop() : null);
    setCommentText("");
    setFileUrl("");
  };

  return (
    <ModalShell onClose={onClose} title={task.title}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
        <Badge ramp={CATEGORY_COLOR[task.category]}>{task.category}</Badge>
        <Badge ramp={PRIORITY_COLOR[task.priority]}>{task.priority}</Badge>
        {isOverdue(task) && <Badge ramp="red">Overdue</Badge>}
        {isDueToday(task) && <Badge ramp="amber">Due today</Badge>}
      </div>

      {task.description && (
        <p style={{ fontSize: 14, color: "var(--color-text-secondary)", marginTop: 0 }}>{task.description}</p>
      )}

      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <div style={{ flex: 1 }}>
          <Field label="Assignee">
            <select style={{ ...inputStyle, padding: "8px 10px" }} value={task.assignee} onChange={(e) => onUpdateTask({ ...task, assignee: e.target.value, updatedAt: new Date().toISOString() })}>
              {MEMBERS.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Status">
            <select style={{ ...inputStyle, padding: "8px 10px" }} value={task.status} onChange={(e) => onUpdateTask({ ...task, status: e.target.value, updatedAt: new Date().toISOString() })}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <div style={{ flex: 1 }}>
          <Field label="Priority">
            <select style={{ ...inputStyle, padding: "8px 10px" }} value={task.priority} onChange={(e) => onUpdateTask({ ...task, priority: e.target.value, updatedAt: new Date().toISOString() })}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Due date">
            <input type="date" style={{ ...inputStyle, padding: "8px 10px" }} value={task.dueDate || ""} onChange={(e) => onUpdateTask({ ...task, dueDate: e.target.value, updatedAt: new Date().toISOString() })} />
          </Field>
        </div>
      </div>

      <div style={{ fontSize: 12, color: "var(--color-text-tertiary)", marginBottom: 16 }}>
        Created by {task.createdBy} · {new Date(task.createdAt).toLocaleDateString()}
      </div>

      <div style={{ borderTop: "1px solid var(--color-border-tertiary)", paddingTop: 14 }}>
        <h4 style={{ fontSize: 14, margin: "0 0 10px" }}>Comments ({comments.length})</h4>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14, maxHeight: 260, overflowY: "auto" }}>
          {comments.length === 0 && (
            <p style={{ fontSize: 13, color: "var(--color-text-tertiary)", margin: 0 }}>No comments yet.</p>
          )}
          {comments
            .slice()
            .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
            .map((c) => (
              <div key={c.id} style={{ fontSize: 13, background: "var(--color-background-secondary)", borderRadius: "var(--border-radius-md)", padding: "8px 10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span style={{ fontWeight: 500 }}>{c.author}</span>
                  <span style={{ fontSize: 11, color: "var(--color-text-tertiary)" }}>{formatTime(c.createdAt)}</span>
                </div>
                <div>{c.text}</div>
                {c.fileUrl && (
                  <a href={c.fileUrl} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: "var(--color-text-info)", display: "inline-flex", alignItems: "center", gap: 4, marginTop: 4 }}>
                    <i className="ti ti-paperclip" style={{ fontSize: 13 }} aria-hidden="true"></i>
                    {c.fileName || "View file"}
                  </a>
                )}
              </div>
            ))}
        </div>
        <textarea style={inputStyle} rows={2} placeholder="Add a comment..." value={commentText} onChange={(e) => setCommentText(e.target.value)} />
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input style={{ ...inputStyle, flex: 1 }} placeholder="Paste file link (optional)" value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} />
          <button onClick={submitComment} disabled={!commentText.trim()} style={primaryButtonStyle(!commentText.trim())}>
            Post
          </button>
        </div>
      </div>

      <div style={{ borderTop: "1px solid var(--color-border-tertiary)", marginTop: 16, paddingTop: 14 }}>
        {!confirmDelete ? (
          <button onClick={() => setConfirmDelete(true)} style={{ fontSize: 13, color: "var(--color-text-danger)", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
            Delete task
          </button>
        ) : (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ fontSize: 13 }}>Delete this task permanently?</span>
            <button onClick={() => onDeleteTask(task.id)} style={{ fontSize: 13, color: "white", background: "var(--color-text-danger)", border: "none", borderRadius: "var(--border-radius-md)", padding: "4px 10px", cursor: "pointer" }}>
              Delete
            </button>
            <button onClick={() => setConfirmDelete(false)} style={{ fontSize: 13, background: "none", border: "none", cursor: "pointer", color: "var(--color-text-secondary)" }}>
              Cancel
            </button>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

function ModalShell({ onClose, title, children }) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        zIndex: 50,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--color-background-primary)",
          borderRadius: "var(--border-radius-lg) var(--border-radius-lg) 0 0",
          width: "100%",
          maxWidth: 520,
          maxHeight: "88vh",
          overflowY: "auto",
          padding: 20,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 17 }}>{title}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--color-text-secondary)", fontSize: 20, lineHeight: 1 }} aria-label="Close">
            <i className="ti ti-x" aria-hidden="true"></i>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function DashboardView({ tasks, standups, todaysStandups }) {
  const byStatus = STATUSES.map((s) => ({ status: s, count: tasks.filter((t) => t.status === s).length }));
  const total = tasks.length;
  const maxCount = Math.max(1, ...byStatus.map((b) => b.count));

  const byMember = MEMBERS.map((m) => {
    const memberTasks = tasks.filter((t) => t.assignee === m.name);
    const done = memberTasks.filter((t) => t.status === "Done").length;
    return { ...m, total: memberTasks.length, done, overdue: memberTasks.filter(isOverdue).length };
  });

  const byCategory = CATEGORIES.map((c) => ({ category: c, count: tasks.filter((t) => t.category === c).length })).filter((c) => c.count > 0);

  return (
    <div>
      <h3 style={{ fontSize: 16, marginBottom: 14 }}>Overview</h3>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 20 }}>
        <StatCard label="Total tasks" value={total} icon="ti-clipboard-list" />
        <StatCard label="Logged today" value={`${todaysStandups.length}/${MEMBERS.length}`} icon="ti-sun" />
      </div>

      <h4 style={{ fontSize: 14, marginBottom: 10 }}>Tasks by status</h4>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 22 }}>
        {byStatus.map((b) => (
          <div key={b.status} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12, color: "var(--color-text-secondary)", width: 80, flexShrink: 0 }}>{b.status}</span>
            <div style={{ flex: 1, height: 16, background: "var(--color-background-secondary)", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ height: "100%", width: `${(b.count / maxCount) * 100}%`, background: "var(--color-text-info)", borderRadius: 4 }} />
            </div>
            <span style={{ fontSize: 12, width: 20, textAlign: "right" }}>{b.count}</span>
          </div>
        ))}
      </div>

      <h4 style={{ fontSize: 14, marginBottom: 10 }}>By team member</h4>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 22 }}>
        {byMember.map((m) => (
          <div key={m.name} style={{ border: "1px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-md)", padding: "10px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 500 }}>{m.name}</div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{m.role}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 13 }}>{m.done}/{m.total} done</div>
              {m.overdue > 0 && <div style={{ fontSize: 11, color: "var(--color-text-danger)" }}>{m.overdue} overdue</div>}
            </div>
          </div>
        ))}
      </div>

      {byCategory.length > 0 && (
        <>
          <h4 style={{ fontSize: 14, marginBottom: 10 }}>By category</h4>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {byCategory.map((c) => (
              <Badge key={c.category} ramp={CATEGORY_COLOR[c.category]}>{c.category} · {c.count}</Badge>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, icon }) {
  return (
    <div style={{ border: "1px solid var(--color-border-tertiary)", borderRadius: "var(--border-radius-lg)", padding: 14 }}>
      <i className={`ti ${icon}`} style={{ fontSize: 18, color: "var(--color-text-secondary)" }} aria-hidden="true"></i>
      <div style={{ fontSize: 22, fontWeight: 500, marginTop: 6 }}>{value}</div>
      <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{label}</div>
    </div>
  );
}
