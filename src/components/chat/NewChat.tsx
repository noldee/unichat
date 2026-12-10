import { useEffect, useState, type FormEvent } from "react";
import { Avatar, useChatContext } from "stream-chat-react";
import type { Channel, UserResponse } from "stream-chat";
import { LuCheck, LuMessageSquarePlus, LuSearch } from "react-icons/lu";
import { ChatDialog } from "./ChatDialog";

export function NewChat({
  close, openChannel,
}: { close: () => void; openChannel: (channel: Channel) => void }) {
  const { client, channelManager } = useChatContext();
  const [mode, setMode] = useState<"direct" | "group">("direct");
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [people, setPeople] = useState<UserResponse[]>([]);
  const [selected, setSelected] = useState<UserResponse[]>([]);
  const [searchStatus, setSearchStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = query.trim();

  useEffect(() => {
    if (!input || !client.userId) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearchStatus("Buscando…");
      void client.queryUsers({
        payload: {
          filter_conditions: {
            id: { $ne: client.userId! },
            name: { $autocomplete: input },
          },
          sort: [{ field: "name", direction: 1 }, { field: "id", direction: 1 }],
          presence: true,
          limit: 20,
        },
      }, { signal: controller.signal }).then(({ users }) => {
        if (controller.signal.aborted) return;
        setPeople(users);
        setSearchStatus(users.length ? "" : "No se encontraron usuarios.");
      }, () => {
        if (!controller.signal.aborted) setSearchStatus("No se pudo buscar. Prueba otro término.");
      });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [input, client]);

  function select(person: UserResponse) {
    setSelected((current) => {
      if (current.some(({ id }) => id === person.id)) return current.filter(({ id }) => id !== person.id);
      return mode === "group" ? [...current, person] : [person];
    });
  }

  const ready = mode === "direct" ? selected.length === 1 : selected.length >= 2 && name.trim().length > 0;

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!client.userId || !ready || busy) return;
    setBusy(true);
    setError("");

    try {
      const members = [client.userId, ...selected.map(({ id }) => id)].map((user_id) => ({ user_id }));
      const channel = mode === "group"
        ? client.channel("team", crypto.randomUUID(), { members, custom: { name: name.trim() } })
        : client.channel("messaging", { members });
      const watched = await channel.watch({ presence: true });
      channelManager.ingestChannel(watched);
      openChannel(watched);
      close();
    } catch {
      setError("No se pudo abrir la conversación. Comprueba los permisos e inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ChatDialog title="Nueva conversación" close={close}>
      <form className="dialog-form" onSubmit={(event) => void create(event)}>
        <div className="segmented" role="group" aria-label="Tipo de conversación">
          <button type="button" aria-pressed={mode === "direct"} disabled={busy} onClick={() => { setMode("direct"); setSelected([]); }}>Privada</button>
          <button type="button" aria-pressed={mode === "group"} disabled={busy} onClick={() => { setMode("group"); setSelected([]); }}>Grupo</button>
        </div>
        {mode === "group" && <label>Nombre del grupo<input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} required /></label>}
        <label>Buscar personas
          <span className="person-search"><LuSearch aria-hidden="true" />
            <input type="search" value={query} placeholder="Nombre de usuario" onChange={(event) => {
              setQuery(event.target.value);
              setPeople([]);
              setSearchStatus("");
            }} />
          </span>
        </label>
        {selected.length > 0 && <div className="selected-people" aria-label="Personas seleccionadas">
          {selected.map((person) => <button type="button" key={person.id} className="person-chip" onClick={() => select(person)}>
            {person.name || person.id} <span aria-hidden="true">×</span>
          </button>)}
        </div>}
        {searchStatus && <p className="muted" role="status">{searchStatus}</p>}
        {people.length > 0 && <ul className="people-results">
          {people.map((person) => {
            const checked = selected.some(({ id }) => id === person.id);
            return <li key={person.id}>
              <button className="person-row" type="button" aria-pressed={checked} onClick={() => select(person)}>
                <Avatar size="lg" userName={person.name || person.id} imageUrl={person.image} isOnline={person.online} aria-hidden="true" />
                <span><strong>{person.name || person.id}</strong><small>{person.online ? "En línea" : "Sin conexión"}</small></span>
                {checked && <LuCheck aria-hidden="true" />}
              </button>
            </li>;
          })}
        </ul>}
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="primary-button" type="submit" disabled={!ready || busy}>
          <LuMessageSquarePlus aria-hidden="true" />
          {busy ? "Abriendo…" : mode === "group" ? "Crear grupo" : "Abrir conversación"}
        </button>
      </form>
    </ChatDialog>
  );
}
