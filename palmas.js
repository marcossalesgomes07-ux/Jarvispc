// Detector de DUAS PALMAS pelo microfone (Web Audio).
// Funciona onde há microfone e permissão: app do PC, ou navegador em localhost/https.
// No app do celular a mesma lógica roda no Java (Ponte.java), porque o http da rede bloqueia o microfone do navegador.
export function palmas(aoDetectar, aoErro) {
  let ctx = null, stream = null, timer = null, ligado = false;

  async function ligar() {
    if (ligado) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      aoErro('Este endereço não libera o microfone (precisa de localhost ou https).'); return false;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch { aoErro('Não consegui usar o microfone (não há um, ou a permissão foi negada).'); return false; }

    ctx = new AudioContext();
    const retomar = () => ctx && ctx.state === 'suspended' && ctx.resume();
    retomar(); addEventListener('pointerdown', retomar, { once: true });
    const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);

    const buf = new Float32Array(an.fftSize);
    let piso = 0.01, prev = 0, ultimo = 0, trava = 0;
    timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
      const rms = Math.sqrt(s / buf.length), t = performance.now();
      const palma = rms > Math.max(0.12, piso * 8) && rms > prev * 2.2;      // pico forte e de subida brusca
      piso += (Math.min(rms, piso * 3 + 0.002) - piso) * 0.02;                // aprende o ruído de fundo
      prev = rms;
      if (!palma || t < trava) return;
      if (ultimo && t - ultimo > 150 && t - ultimo < 900) { ultimo = 0; trava = t + 2500; aoDetectar(); }
      else if (!ultimo || t - ultimo >= 900) ultimo = t;
    }, 25);
    ligado = true; return true;
  }

  function desligar() {
    clearInterval(timer);
    if (stream) stream.getTracks().forEach(x => x.stop());
    if (ctx) ctx.close();
    ctx = stream = null; ligado = false;
  }
  return { ligar, desligar, get ligado() { return ligado; } };
}
