// Mapa do trajeto da viagem (só leitura): pontos numerados em ordem e a linha
// ligando saída → paradas → destino → retorno.
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { adicionarCamadaBase } from '@/lib/mapa/camadaBase';
import type { ViagemPonto } from '@/hooks/useTransito';
import { COR_PONTO } from '@/lib/viagens';

export function TrajetoMapa({ pontos, className }: { pontos: ViagemPonto[]; className?: string }) {
  const divRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!divRef.current || pontos.length === 0) return;
    const map = L.map(divRef.current, { zoomControl: true, attributionControl: false });
    const tirarFundo = adicionarCamadaBase(map);
    const latlngs = pontos.map((p) => [p.latitude, p.longitude] as [number, number]);
    if (latlngs.length > 1) L.polyline(latlngs, { color: '#2563eb', weight: 3, opacity: 0.7, dashArray: '6 6' }).addTo(map);
    pontos.forEach((p, i) => {
      const icon = L.divIcon({
        className: '',
        html: `<div style="background:${COR_PONTO[p.tipo]};color:#fff;border:2px solid #fff;border-radius:9999px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font:600 12px system-ui;box-shadow:0 1px 3px rgba(0,0,0,.4)">${i + 1}</div>`,
        iconSize: [24, 24], iconAnchor: [12, 12],
      });
      L.marker([p.latitude, p.longitude], { icon }).addTo(map);
    });
    if (latlngs.length === 1) map.setView(latlngs[0], 14);
    else map.fitBounds(L.latLngBounds(latlngs), { padding: [30, 30], maxZoom: 15 });
    const t = setTimeout(() => map.invalidateSize(), 80);
    return () => { clearTimeout(t); try { tirarFundo(); map.remove(); } catch { /* ok */ } };
  }, [pontos]);

  if (pontos.length === 0) return null;
  return <div ref={divRef} className={className ?? 'isolate h-64 w-full rounded-lg border overflow-hidden'} />;
}
