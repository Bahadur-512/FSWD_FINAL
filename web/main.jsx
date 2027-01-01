import React, {
  useState,
  useEffect,
  useMemo,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import {
  useLocation,
  useNavigate,
  HashRouter,
  Routes,
  Route,
  NavLink,
} from "react-router-dom";
import { Provider, useSelector, useDispatch } from "react-redux";
import { configureStore, createSlice } from "@reduxjs/toolkit";
import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";
const api = async (path, body) => {
  const r = await fetch("/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + sessionStorage.token,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401 && path !== "login") {
    sessionStorage.clear();
    sessionStorage.expired = "1";
    location.reload();
    throw Error("Session expired");
  }
  const data = await r.json();
  if (!r.ok) throw Error(data.message || r.statusText);
  return data;
};
const selection = createSlice({
  name: "selection",
  initialState: [],
  reducers: {
    toggle: (list, { payload: s }) =>
      list.includes(s) ? list.filter((i) => i !== s) : [...list, s],
    set: (_, a) => a.payload,
  },
});
const store = configureStore({ reducer: selection.reducer });
const Folio = createContext(null);
const pct = (n) => (100 * n).toFixed(1) + "%";
function useFolio(id, at) {
  const [folio, set] = useState(null),
    [error, fail] = useState("");
  const refresh = () =>
    api("api/folio/" + id + at)
      .then((s) => {
        set((old) => (old && old.version > s.version ? old : s));
        fail("");
      })
      .catch((e) => fail("Disconnected or rejected / " + e.message));
  useEffect(() => {
    set(null);
    refresh();
    if (at) return;
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [id, at]);
  return { folio, error, refresh, set };
}
function Login({ enter }) {
  const [name, user] = useState("curator"),
    [password, pass] = useState(""),
    [error, msg] = useState("");
  async function login(e) {
    e.preventDefault();
    try {
      const info = await api("login", { name, password });
      sessionStorage.removeItem("expired");
      sessionStorage.token = info.token;
      sessionStorage.role = info.role;
      enter(info.role);
    } catch (x) {
      msg(x.message);
    }
  }
  return (
    <main className="container auth">
      <small>ROYAL ARCHIVE / THE TWO DEPOSITIONS</small>
      <h1>Palimpsest</h1>
      <p>One word survives. Which account did it belong to?</p>
      {sessionStorage.expired && (
        <p role="alert">Session expired. Sign in again.</p>
      )}
      <form onSubmit={login}>
        <label>
          Console
          <select value={name} onChange={(e) => user(e.target.value)}>
            {["curator", "examiner", "historian"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Password
          <input
            required
            type="password"
            value={password}
            onChange={(e) => pass(e.target.value)}
          />
        </label>
        <button>Sign in</button>
        <p role="alert">{error}</p>
      </form>
    </main>
  );
}
const fact = (r) =>
  r.kind === "upper"
    ? r.a + " in Dawn"
    : r.kind === "turned"
      ? r.a + " turned"
      : r.a + (r.kind === "same" ? " with " : " precedes ") + r.b;
function Finding({ f }) {
  return (
    <section className="metrics">
      <div>
        <small>Archive finding</small>
        <strong>{f.verdict}</strong>
      </div>
      <div>
        <small>Physical / texts</small>
        <strong>
          {f.total} / {f.transcriptions}
        </strong>
      </div>
      <div>
        <small>Denied / affirmed</small>
        <strong>
          {f.negative} / {f.positive}
        </strong>
      </div>
      <div>
        <small>Opposing pairs</small>
        <strong>{f.pairs}</strong>
      </div>
      <div>
        <small>Weight for denial</small>
        <strong>{f.confidence == null ? "—" : pct(f.confidence)}</strong>
      </div>
    </section>
  );
}
function Witness({ code }) {
  const { s, path, run } = useContext(Folio);
  const [item, show] = useState(null);
  useEffect(() => {
    if (!code) {
      show(null);
      return;
    }
    run(async () =>
      show(await api(path + "/check?at=" + s.version, { key: code })),
    );
  }, [code, s.version]);
  if (!item?.key) return null;
  return (
    <div className="paper">
      {item.lines.map((text, i) => (
        <div key={i}>
          <small>
            {i ? "Dusk" : "Dawn"} · {item.names[i].join("  ")}
          </small>
          <h3>{text}</h3>
        </div>
      ))}
      <details>
        <summary>Seam record / {item.score.toFixed(4)}</summary>
        <p>Disagrees with {item.rejected.join(", ") || "no boxes"}</p>
        {Object.entries(item.boxes).map(([k, list]) => (
          <p key={k}>
            {k} / {list.map(fact).join(", ")}
          </p>
        ))}
        <table>
          <thead>
            <tr>
              <th>Seam</th>
              <th>Ink</th>
              <th>Fibres</th>
              <th>Gap</th>
              <th>Fit</th>
            </tr>
          </thead>
          <tbody>
            {item.seams.map((e) => (
              <tr key={e.from}>
                <td>
                  {e.from} → {e.to}
                </td>
                <td>{e.ink}</td>
                <td>{e.fibres}</td>
                <td>{e.gap}</td>
                <td>{pct(e.p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
function Board({ code }) {
  const { s, c, path, run } = useContext(Folio);
  const [tiles, place] = useState(code.split(/[./]/)),
    [pick, choose] = useState(null),
    [msg, note] = useState("");
  const strip = (x) => c.fragments.find((t) => t.id === x.slice(0, -1));
  const t = pick === null ? null : strip(tiles[pick]);
  const n = c.length,
    key = tiles.slice(0, n).join(".") + "/" + tiles.slice(n).join(".");
  function select(j) {
    note("");
    if (!t || j === pick) return choose(j);
    const b = strip(tiles[j]);
    if (
      !t.slots.includes(j % n) ||
      !b.slots.includes(pick % n) ||
      j % n === 0 ||
      pick % n === 0
    ) {
      note(
        "Slot or Dawn/Dusk anchor would be violated. Select a different destination.",
      );
      return;
    }
    let next = tiles.slice();
    [next[j], next[pick]] = [next[pick], next[j]];
    place(next);
    choose(null);
  }
  return (
    <section>
      <h3>Arrange the strips</h3>
      <p>
        Select a strip, then its exchange partner. Tab and Enter work
        throughout.
      </p>
      {["Dawn", "Dusk"].map((name, i) => (
        <div key={name}>
          <small>{name}</small>
          <div className="strips">
            {tiles.slice(i * n, i * n + n).map((x, k) => (
              <button
                key={x}
                aria-pressed={pick === i * n + k}
                onClick={() => select(i * n + k)}
              >
                <b>
                  {x} ·{" "}
                  {x.endsWith("-")
                    ? [...strip(x).marks].reverse().join("")
                    : strip(x).marks}
                </b>
                {strip(x).words}
              </button>
            ))}
          </div>
        </div>
      ))}
      {t && (
        <div className="paper">
          {t.id} · slots {t.slots.join(", ")} · ink {t.ink} · fibres {t.fibres}{" "}
          · level {t.level}
          <p>
            {[...c.cards, ...c.tests]
              .filter((r) => [r.a, r.b].includes(t.id))
              .map((r) => (r.box || r.id) + " " + fact(r))
              .join(" / ")}
          </p>
          {t.turn && (
            <button
              onClick={() => {
                place(
                  tiles.map((x, i) =>
                    i === pick ? t.id + (x.endsWith("-") ? "+" : "-") : x,
                  ),
                );
                note("");
              }}
            >
              Reverse
            </button>
          )}
          <button onClick={() => choose(null)}>Deselect</button>
        </div>
      )}
      <p>{key}</p>
      <button
        onClick={() =>
          run(async () => {
            const r = await api(path + "/check?at=" + s.version, { key });
            note(r.key ? "Admitted" : r.error);
          })
        }
      >
        Verify strips
      </button>{" "}
      <span role="status">{msg}</span>
    </section>
  );
}
function Proof({ f }) {
  return (
    <article>
      <p>{f.label}</p>
      {f.proof && (
        <p>
          Minimum evidence · {f.proof.ids.join(", ") || "Opening only"} (
          {f.proof.checked} subsets checked)
        </p>
      )}
      {f.repair && (
        <p>
          Minimum withdrawal · {f.repair.ids?.join(", ") || "No modern repair"}{" "}
          ({f.repair.checked} checked)
        </p>
      )}
      {f.changes.length > 0 && (
        <details>
          <summary>
            Compare opposite readings · {f.changes.length} changed positions
          </summary>
          {f.witnesses.map((w) => (
            <div key={w.key}>
              <b>{w.denied ? "Denial" : "Affirmation"}</b>
              <p>
                {w.key} · {w.score.toFixed(5)}
              </p>
              {w.lines.join(" / ")}
            </div>
          ))}
          <p>Changed / {f.changes.join(" · ")}</p>
          <p>
            Denial minus affirmation, log contributions /{" "}
            {f.deltas.map(([k, v]) => k + " " + v.toFixed(4)).join(" · ")}
          </p>
        </details>
      )}
      {f.total > 0 && (
        <details>
          <summary>Ranked readings and constant comparison</summary>
          {f.candidates.map((r, i) => (
            <p key={r.key}>
              {i + 1}. {r.key} / {r.score.toFixed(5)} /{" "}
              {r.denied ? "Denial" : "Affirmation"}
            </p>
          ))}
          <p>
            Constant · {pct(f.constant.confidence)} denial · tied at{" "}
            {f.constant.score.toFixed(4)}
          </p>
          {f.constant.top.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </details>
      )}
    </article>
  );
}
function Table() {
  const { c, s, run, path } = useContext(Folio);
  const f = s.finding,
    pinned = useSelector((v) => v),
    dispatch = useDispatch();
  const [draft, edit] = useState(""),
    [notice, report] = useState("");
  const choices = useMemo(
    () =>
      Array.from(
        new Set(
          [...f.candidates.map((t) => t.key), f.contrast].filter(Boolean),
        ),
      ),
    [f],
  );
  return (
    <>
      <Finding f={f} />
      <Proof f={f} />
      <div className="row g-4">
        <section className="col-lg-7">
          <h2>Reading table</h2>
          {choices.length > 0 && (
            <>
              <label>
                Candidate
                <select value={draft} onChange={(e) => edit(e.target.value)}>
                  <option value="">Choose a reconstruction</option>
                  {choices.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <Board key={draft || choices[0]} code={draft || choices[0]} />
              <Witness code={draft || choices[0]} />
              <button
                onClick={() =>
                  dispatch(selection.actions.set([draft || choices[0]]))
                }
              >
                Pin reading
              </button>
              {f.contrast && (
                <button onClick={() => edit(f.contrast)}>
                  Opposing reading
                </button>
              )}
              {pinned[0] && (
                <>
                  <h3>Pinned comparison</h3>
                  <Witness code={pinned[0]} />
                </>
              )}
            </>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const data = await api(path + "/check?at=" + s.version, {
                  key: e.target.order.value,
                });
                report(data?.key ? "Admitted" : "Not admitted");
                if (data?.key) edit(data.key);
              });
            }}
          >
            <label>
              Manual order
              <input name="order" placeholder="A+.Q+…/B+.W+…" required />
            </label>
            <button>Check order</button> {notice}
          </form>
        </section>
        <aside className="col-lg-5">
          <h2>Fragment tray</h2>
          <div className="tray">
            {c.fragments.map((t) => (
              <div key={t.id}>
                <small>
                  slots {t.slots.join(",")} ·{t.id} / {t.marks}{" "}
                  {t.turn ? "↻" : ""}
                </small>
                <span>{t.words}</span>
              </div>
            ))}
          </div>
          <h3>Archive cards</h3>
          {c.cards.map((r, i) => (
            <p key={i}>
              <b>{r.box}</b> · {fact(r)} / {r.yes ? "yes" : "no"}
            </p>
          ))}
        </aside>
      </div>
    </>
  );
}
function Lab() {
  const { s, c, path, role, send, run } = useContext(Folio);
  const [guide, save] = useState(null);
  useEffect(() => {
    if (s.phase === "Study")
      run(async () => save(await api(path + "/plan?at=" + s.version)));
    else save(null);
  }, [s.version]);
  return (
    <>
      <Finding f={s.finding} />
      <div className="row g-4">
        <section className="col-lg-7">
          <h2>Conservation desk</h2>
          {role === "curator" && s.phase === "Sealed" && (
            <button onClick={() => send({ action: "open" })}>
              Open collection
            </button>
          )}
          {role === "curator" && s.phase === "Study" && (
            <button onClick={() => send({ action: "submit" })}>
              Submit for review
            </button>
          )}
          {role === "historian" && s.phase === "Review" && (
            <button onClick={() => send({ action: "publish" })}>
              Publish finding
            </button>
          )}
          {s.pending && (
            <div className="paper">
              <h3>Pending · {s.pending}</h3>
              {role === "examiner" &&
                ["yes", "no", "blank"]
                  .filter(
                    (x) =>
                      x !== "blank" ||
                      !s.readings.some((r) => r.answer === "blank"),
                  )
                  .map((answer) => (
                    <button
                      key={answer}
                      onClick={() =>
                        send({ action: "record", test: s.pending, answer })
                      }
                    >
                      Record {answer}
                    </button>
                  ))}
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th>Test</th>
                <th>Question</th>
                <th>Sites</th>
                <th>Cost</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {c.tests.map((t) => (
                <tr key={t.id}>
                  <td>{t.id}</td>
                  <td>{fact(t)}</td>
                  <td>{t.patches.join(", ")}</td>
                  <td>{t.cost}</td>
                  <td>
                    {s.readings.find((r) => r.test === t.id)?.answer || "—"}
                    {s.phase === "Study" &&
                      role === "curator" &&
                      s.available.includes(t.id) && (
                        <button
                          onClick={() =>
                            send({ action: "authorise", test: t.id })
                          }
                        >
                          Use {t.id}
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {role === "examiner" &&
            s.phase === "Study" &&
            s.readings.some((r) => r.answer !== "blank") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = new FormData(e.target);
                  send({
                    action: "revise",
                    ...Object.fromEntries(d.entries()),
                  });
                }}
              >
                <h3>Transcript revision</h3>
                <select aria-label="Reading" name="test">
                  {s.readings
                    .filter((r) => r.answer !== "blank")
                    .map((r) => (
                      <option key={r.test}>{r.test}</option>
                    ))}
                </select>
                <select aria-label="Answer" name="answer">
                  <option>yes</option>
                  <option>no</option>
                </select>
                <input
                  aria-label="Reason"
                  name="reason"
                  required
                  placeholder="Reason"
                />
                <button>Revise</button>
              </form>
            )}
        </section>
        <aside className="col-lg-5">
          <h2>Inspection study</h2>
          <p>Free patches · {s.patches.join(", ") || "none"}</p>
          <b>
            {guide?.choices.length
              ? "Preferred / " + guide.choices[0].id
              : s.finding.total
                ? ""
                : "Planning suspended"}
          </b>
          {guide && <p>{guide.states} states examined</p>}
          {guide?.choices.map((t) => (
            <details key={t.id}>
              <summary>
                {t.id} · worst {t.worst} pairs · mean {t.mean.toFixed(3)} · cost{" "}
                {t.cost.toFixed(3)}
              </summary>
              {t.branches.map((b) => (
                <p key={b.answer}>
                  {b.answer} / {b.size} readings / {b.pairs} terminal pairs ·{" "}
                  {pct(b.p)} · {b.budget} credits · {b.next.id}
                  {b.next.branches.map((x) => (
                    <span className="d-block ps-3" key={x.answer}>
                      {x.answer} ({pct(x.p)}) · {x.next.id} / {x.budget} credits
                      / {x.pairs} worst
                    </span>
                  ))}
                </p>
              ))}
            </details>
          ))}
        </aside>
      </div>
    </>
  );
}
function Archive() {
  const navigate = useNavigate();
  const { s, id, path, run } = useContext(Folio);
  const [past, set] = useState(null),
    [events, list] = useState([]),
    [preview, show] = useState(null);
  useEffect(() => {
    run(async () => list(await api(path + "/events")));
  }, [s.version]);
  const v = past || s;
  return (
    <>
      <h2>Ledger · version {v.version}</h2>
      <button
        onClick={() => {
          navigate("/ledger?folio=" + id);
        }}
      >
        Return to live
      </button>
      <a
        download={id + ".json"}
        href={
          "data:application/json;charset=utf-8," +
          encodeURIComponent(JSON.stringify(events, null, 2))
        }
      >
        Export journal
      </a>
      <button onClick={() => window.print()}>Print finding</button>
      <Finding f={v.finding} />
      <Proof f={v.finding} />
      <button onClick={() => navigate("/ledger?folio=" + id + "&at=0")}>
        Opening v0
      </button>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () =>
            show(
              await api(
                path +
                  "/analysis?at=" +
                  v.version +
                  "&allowance=" +
                  e.target.a.value,
              ),
            ),
          );
        }}
      >
        <label>
          Temporary box allowance
          <input
            type="number"
            name="a"
            min="0"
            max="99"
            required
            defaultValue={s.catalogue.allowance}
          />
        </label>
        <button>Compare allowance</button>
      </form>
      <div className="row g-4">
        <section className="col-md-6">
          <h3>Commands</h3>
          {events.map((e) => (
            <div key={e.seq}>
              <button
                onClick={() =>
                  navigate("/ledger?folio=" + id + "&at=" + e.version)
                }
              >
                v{e.version}
              </button>{" "}
              {e.actor} / {e.command.action} {e.command.test} {e.command.answer}{" "}
              {e.command.reason}{" "}
              {e.command.action === "record" &&
                events.find(
                  (x) =>
                    x.version > e.version &&
                    x.command.action === "revise" &&
                    x.command.test === e.command.test,
                ) && (
                  <b>
                    {" "}
                    · superseded at v
                    {
                      events.find(
                        (x) =>
                          x.version > e.version &&
                          x.command.action === "revise" &&
                          x.command.test === e.command.test,
                      ).version
                    }
                  </b>
                )}
              <details>
                <summary>Trace</summary>
                {e.at} · {e.request}
              </details>
            </div>
          ))}
        </section>
        <section className="col-md-6">
          <h3>Reading history</h3>
          {v.readings.map((r) => (
            <p key={r.test}>
              {r.test} · {r.answer} · rev {r.revision}
              <button
                onClick={() =>
                  run(async () =>
                    show(
                      await api(
                        path + "/analysis?at=" + v.version + "&omit=" + r.test,
                      ),
                    ),
                  )
                }
              >
                Preview without {r.test}
              </button>
            </p>
          ))}
          {preview && (
            <>
              <h3>Temporary comparison</h3>
              <Finding f={preview} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
function Desk({ role, logout }) {
  const navigate = useNavigate(),
    loc = useLocation(),
    params = new URLSearchParams(loc.search),
    id = params.get("folio") || "citadel",
    at = params.has("at") ? "?at=" + params.get("at") : "";
  const [msg, note] = useState(""),
    [retry, remember] = useState(null);
  const { folio: s, set, error, refresh } = useFolio(id, at),
    c = s?.catalogue;
  const path = "api/folio/" + id;
  const run = async (fn) => {
    try {
      note("");
      await fn();
    } catch (e) {
      note(e.message);
    }
  };
  const send = (body) =>
    run(async () => {
      const cmd =
        body.version === undefined
          ? { ...body, version: s.version, key: crypto.randomUUID() }
          : body;
      remember(cmd);
      note("Pending confirmation");
      try {
        const r = await api(path, cmd);
        set(r);
        remember(null);
        note("Accepted v" + r.version);
        refresh();
      } catch (e) {
        if (!(e instanceof TypeError)) remember(null);
        throw Error("Rejected or disconnected / " + e.message);
      }
    });
  return (
    <main className="container py-4">
      <header>
        <b>PALIMPSEST / {role}</b>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(loc.pathname + "?folio=" + e.target.folio.value);
            store.dispatch(selection.actions.set([]));
          }}
        >
          <input
            name="folio"
            aria-label="Folio"
            defaultValue={id}
            pattern="[a-z0-9\\-]{1,40}"
            required
          />
          <button>Load</button>
        </form>
        <button onClick={logout}>Sign out</button>
      </header>
      <nav>
        <NavLink to={"/" + loc.search}>Reconstructions</NavLink>
        <NavLink to={"/lab" + loc.search}>Inspections</NavLink>
        <NavLink to={"/ledger" + loc.search}>Ledger</NavLink>
      </nav>
      {(msg || error) && (
        <p role="alert">
          {error || msg}
          {retry && msg !== "Pending confirmation" && (
            <button onClick={() => send(retry)}>Retry same key</button>
          )}
          <button onClick={refresh}>Refresh</button>
        </p>
      )}
      {s && c ? (
        <Folio.Provider
          value={{ s, c, path, id, run, send, role: at ? "reader" : role }}
        >
          <p>
            {at && (
              <button onClick={() => navigate(loc.pathname + "?folio=" + id)}>
                Historical · return live
              </button>
            )}
            {c.name} / {id} / {s.phase} / v{s.version} · {s.budget} credits left
          </p>
          <small>
            Catalogue {s.collectionRevision} · model {s.modelRevision}
          </small>
          <Routes key={id + s.version}>
            <Route path="/" element={<Table />} />
            <Route path="/lab" element={<Lab />} />
            <Route path="/ledger" element={<Archive />} />
          </Routes>
        </Folio.Provider>
      ) : (
        <p>Reading the archive…</p>
      )}
    </main>
  );
}
function App() {
  const loc = useLocation();
  useEffect(() => {
    store.dispatch(selection.actions.set([]));
  }, [loc.search]);
  const [role, enter] = useState(sessionStorage.role);
  return role ? (
    <Desk
      key={loc.search}
      role={role}
      logout={() => {
        sessionStorage.clear();
        store.dispatch(selection.actions.set([]));
        enter("");
      }}
    />
  ) : (
    <Login enter={enter} />
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <HashRouter>
      <App />
    </HashRouter>
  </Provider>,
);
