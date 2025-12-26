import { useCallback } from 'react';

interface GenieOptions {
  duration?: number;
  maxWarp?: number;
  easing?: string;
}

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

export function useGenieEffect() {
  const genieClose = useCallback(async ({
    windowEl,
    targetEl,
    opts,
  }: {
    windowEl: HTMLElement;
    targetEl: HTMLElement;
    opts?: GenieOptions;
  }) => {
    const { duration = 650, maxWarp = 55, easing = "cubic-bezier(.2,.9,.2,1)" } = opts ?? {};
    const start = windowEl.getBoundingClientRect();
    const end = targetEl.getBoundingClientRect();

    // Overlay clone
    const overlay = windowEl.cloneNode(true) as HTMLElement;
    overlay.style.position = "fixed";
    overlay.style.left = `${start.left}px`;
    overlay.style.top = `${start.top}px`;
    overlay.style.width = `${start.width}px`;
    overlay.style.height = `${start.height}px`;
    overlay.style.margin = "0";
    overlay.style.zIndex = "9999";
    overlay.style.transformOrigin = "top left";
    overlay.classList.add("genieOverlay");

    document.body.appendChild(overlay);

    // Cache la vraie fenêtre pendant l'anim
    windowEl.style.visibility = "hidden";

    const dx = end.left - start.left;
    const dy = end.top - start.top;
    const sx = end.width / start.width;
    const sy = end.height / start.height;

    // WAAPI: mouvement global
    const anim = overlay.animate(
      [
        { transform: `translate(0px, 0px) scale(1, 1)`, opacity: '1' },
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: '0.3' }
      ],
      { duration, easing, fill: "forwards" }
    );

    // Distorsion: update d'un SVG filter paramétrable
    const disp = document.getElementById("genieDisp") as SVGFEDisplacementMapElement | null;
    overlay.style.filter = disp ? "url(#genieFilter)" : "";

    const t0 = performance.now();
    const tick = () => {
      const t = clamp01((performance.now() - t0) / duration);
      // Courbe simple: fort au milieu, faible aux extrêmes
      const warp = Math.sin(Math.PI * t) * maxWarp;

      if (disp) disp.setAttribute("scale", String(warp));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    await anim.finished;

    overlay.remove();
  }, []);

  const genieOpen = useCallback(async ({
    windowEl,
    targetEl,
    opts,
  }: {
    windowEl: HTMLElement;
    targetEl: HTMLElement;
    opts?: GenieOptions;
  }) => {
    const { duration = 550, maxWarp = 75, easing = "cubic-bezier(.2,.9,.3,1)" } = opts ?? {};
    
    // Mesurer les positions
    const buttonRect = targetEl.getBoundingClientRect();
    const windowRect = windowEl.getBoundingClientRect();
    
    // Calculer le centre du bouton (point de "succion" pour la fermeture)
    const sinkX = buttonRect.left + buttonRect.width / 2;
    const sinkY = buttonRect.top + buttonRect.height / 2;
    
    // Cache la fenêtre vraie
    windowEl.style.visibility = "hidden";
    windowEl.style.opacity = "0";

    // Créer l'overlay qui démarre du bouton
    const overlay = windowEl.cloneNode(true) as HTMLElement;
    overlay.style.position = "fixed";
    overlay.style.left = `${windowRect.left}px`;
    overlay.style.top = `${windowRect.top}px`;
    overlay.style.width = `${windowRect.width}px`;
    overlay.style.height = `${windowRect.height}px`;
    overlay.style.margin = "0";
    overlay.style.zIndex = "9999";
    overlay.style.transformOrigin = "center center";
    overlay.classList.add("genieOverlay");
    
    // Position/scale initiale (depuis le bouton)
    const initialScale = 0.05;
    const dx = sinkX - (windowRect.left + windowRect.width / 2);
    const dy = sinkY - (windowRect.top + windowRect.height / 2);
    
    overlay.style.transform = `translate(${dx}px, ${dy}px) scale(${initialScale})`;
    overlay.style.opacity = "0";

    document.body.appendChild(overlay);

    // Petite pause pour que le DOM se stabilise
    await new Promise(resolve => setTimeout(resolve, 10));

    // WAAPI: explosion depuis le bouton vers la fenêtre
    const anim = overlay.animate(
      [
        { 
          transform: `translate(${dx}px, ${dy}px) scale(${initialScale})`,
          opacity: '0',
          filter: 'blur(4px)'
        },
        { 
          transform: `translate(${dx * 0.4}px, ${dy * 0.4}px) scale(0.4)`,
          opacity: '0.7',
          filter: 'blur(2px)',
          offset: 0.3
        },
        { 
          transform: `translate(0px, 0px) scale(1)`,
          opacity: '1',
          filter: 'blur(0px)'
        }
      ],
      { duration, easing, fill: "forwards" }
    );

    // Distorsion SVG avec pull vers le point de succion
    const disp = document.getElementById("genieDisp") as SVGFEDisplacementMapElement | null;
    overlay.style.filter = disp ? "url(#genieFilter)" : "";

    // Calculer l'angle et la distance pour orienter la distorsion vers le point de succion
    const centerX = windowRect.left + windowRect.width / 2;
    const centerY = windowRect.top + windowRect.height / 2;
    const angle = Math.atan2(sinkY - centerY, sinkX - centerX);

    const t0 = performance.now();
    const tick = () => {
      const t = clamp01((performance.now() - t0) / duration);
      // Forte distorsion au milieu de l'animation
      const warp = Math.sin(Math.PI * t) * maxWarp;

      if (disp) {
        disp.setAttribute("scale", String(warp));
        // Encoder l'angle dans les valeurs pour orienter la distorsion
        const rotationEffect = Math.cos(angle) * 0.5 + 0.5;
        disp.setAttribute("xChannelSelector", rotationEffect > 0.5 ? "R" : "G");
      }
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    await anim.finished;

    // Cleanup
    overlay.remove();
    windowEl.style.visibility = "visible";
    windowEl.style.opacity = "1";
  }, []);

  return { genieOpen, genieClose };
}
