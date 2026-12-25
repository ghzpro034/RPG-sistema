import { Image as ImageIcon } from "lucide-react";

// A imagem de um item ou carta, ou o mesmo ícone discreto em todo lugar quando ainda não há imagem.
// Quem usa dá a moldura e o tamanho.
export function ImagemDoItem({ url }: { url: string | null }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Supabase
    <img src={url} alt="" className="size-full object-cover" />
  ) : (
    <span className="flex size-full items-center justify-center">
      <ImageIcon className="size-5 text-muted-foreground/60" aria-hidden />
    </span>
  );
}
