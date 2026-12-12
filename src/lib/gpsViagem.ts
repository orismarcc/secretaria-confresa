// GPS para as etapas da viagem. Diferente do operador (gpsPreciso.ts), aqui NÃO
// há limite de região: a viagem pode ir a Cuiabá ou outro estado.
//   * aceita na hora a primeira leitura boa (≤ precisaoBoaM);
//   * no fim da espera, usa a melhor leitura se for aceitável (≤ precisaoMaxM);
//   * senão devolve null (o condutor tenta de novo — o ponto é obrigatório).
// Funciona sem internet (o GPS do aparelho não depende de sinal de dados).

export interface LeituraViagem { latitude: number; longitude: number; precisaoM: number | null }

export interface OpcoesGpsViagem { esperaMs?: number; precisaoBoaM?: number; precisaoMaxM?: number }

/** Escolhe a melhor leitura recebida (menor erro), se for aceitável. */
export function melhorLeitura(leituras: LeituraViagem[], precisaoMaxM: number): LeituraViagem | null {
  const validas = leituras.filter((l) => Number.isFinite(l.latitude) && Number.isFinite(l.longitude)
    && !(l.latitude === 0 && l.longitude === 0) && Math.abs(l.latitude) <= 90 && Math.abs(l.longitude) <= 180);
  const comPrecisao = validas.filter((l) => l.precisaoM != null && l.precisaoM <= precisaoMaxM)
    .sort((a, b) => (a.precisaoM as number) - (b.precisaoM as number));
  return comPrecisao[0] ?? null;
}

export function lerGpsViagem(opcoes: OpcoesGpsViagem = {}): Promise<LeituraViagem | null> {
  const esperaMs = opcoes.esperaMs ?? 20000;
  const precisaoBoaM = opcoes.precisaoBoaM ?? 50;
  const precisaoMaxM = opcoes.precisaoMaxM ?? 300;

  return new Promise((resolve) => {
    const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geo) { resolve(null); return; }
    const recebidas: LeituraViagem[] = [];
    let fim = false;
    let watchId: number | null = null;
    const terminar = (r: LeituraViagem | null) => {
      if (fim) return;
      fim = true;
      clearTimeout(timer);
      if (watchId !== null) { try { geo.clearWatch(watchId); } catch { /* ok */ } }
      resolve(r);
    };
    const timer = setTimeout(() => terminar(melhorLeitura(recebidas, precisaoMaxM)), esperaMs);
    try {
      watchId = geo.watchPosition(
        (pos) => {
          const l = { latitude: pos.coords.latitude, longitude: pos.coords.longitude,
            precisaoM: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null };
          recebidas.push(l);
          if (l.precisaoM != null && l.precisaoM <= precisaoBoaM && melhorLeitura([l], precisaoBoaM)) terminar(l);
        },
        (erro) => { if (erro.code === erro.PERMISSION_DENIED) terminar(null); },
        { enableHighAccuracy: true, maximumAge: 0, timeout: esperaMs },
      );
    } catch { terminar(null); }
  });
}

/** Reduz a foto (lado maior 1600 px, JPEG) para enviar rápido mesmo com sinal fraco. */
export async function reduzirFoto(arquivo: Blob, ladoMax = 1600): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    const escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * escala));
    canvas.height = Math.max(1, Math.round(bmp.height * escala));
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
    return blob ?? arquivo;
  } catch {
    return arquivo;  // navegador sem suporte: envia a original
  }
}
