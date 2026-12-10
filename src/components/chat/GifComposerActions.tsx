import { useEffect, useState } from "react";
import { LuImagePlay } from "react-icons/lu";
import { AdditionalMessageComposerActions, useMessageComposerController, useStateStore } from "stream-chat-react";
import { searchGifs, type Gif } from "../../giphy";
import attribution from "../../assets/giphy-attribution.png";
import { ChatDialog } from "./ChatDialog";

function GifPicker({ close, choose }: { close: () => void; choose: (gif: Gif) => void }) {
  const [query, setQuery] = useState("");
  const [gifs, setGifs] = useState<Gif[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setStatus("Buscando…");
      void searchGifs(query.trim(), controller.signal).then((gifs) => {
        if (controller.signal.aborted) return;
        setGifs(gifs);
        setStatus(gifs.length ? "" : "No se encontraron GIF.");
      }, () => {
        if (!controller.signal.aborted) setStatus("No se pudo buscar en GIPHY.");
      });
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <ChatDialog title="Buscar GIF" close={close}>
      <div className="dialog-form">
        <label>Buscar en GIPHY
          <input type="search" maxLength={80} value={query} onChange={(event) => {
            setQuery(event.target.value);
            setGifs([]);
            setStatus("");
          }} />
        </label>
        {status && <p role="status" className="muted">{status}</p>}
        <div className="grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {gifs.map((gif) => (
            <button key={gif.id} type="button" className="gif-result" onClick={() => choose(gif)}>
              <img src={gif.preview} alt={gif.title} loading="lazy" />
            </button>
          ))}
        </div>
        <img className="giphy-attribution" src={attribution} alt="Powered by GIPHY" />
      </div>
    </ChatDialog>
  );
}

export function GifComposerActions() {
  const composer = useMessageComposerController();
  const { command } = useStateStore(composer.textComposer.state, ({ command }) => ({ command }));
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center">
      <AdditionalMessageComposerActions />
      {!command && <button type="button" className="icon-button gif-toggle" aria-label="Buscar GIF" title="Buscar GIF"
        onClick={() => setOpen(true)}><LuImagePlay /></button>}
      {open && <GifPicker close={() => setOpen(false)} choose={(gif) => {
        composer.attachmentManager.upsertAttachments([{
          type: "image",
          image_url: gif.url,
          thumb_url: gif.preview,
          fallback: gif.title,
          custom: {},
        }]);
        setOpen(false);
      }} />}
    </div>
  );
}
