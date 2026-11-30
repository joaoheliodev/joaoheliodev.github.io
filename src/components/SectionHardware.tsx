import { useState } from 'react';
import { ESP32_MILESTONES } from '../data/codexData';
import { DossierTabs, type DossierTabItem } from './DossierTabs';
import { FolioReveal } from './FolioReveal';

const TOTAL_VAGAS = 6;
// COOLDOWN_MS = 2000 (anti-repique por sensor); PAUSA_CROSSTALK_US = 5000UL (5 ms entre sensores).
const COOLDOWN_MS = 2000;

interface LogEntry {
  id: number;
  text: string;
  level: 'ok' | 'warn' | 'crit' | 'info';
}

type HwTab = 'arch' | 'pins' | 'timeline';
const HW_TABS: readonly DossierTabItem<HwTab>[] = [
  {
    id: 'arch',
    label: (
      <>
        <span className="tab-sec">§ 1</span> Arquitetura
      </>
    ),
  },
  {
    id: 'pins',
    label: (
      <>
        <span className="tab-sec">§ 2</span> Pinagem GPIO
      </>
    ),
  },
  {
    id: 'timeline',
    label: (
      <>
        <span className="tab-sec">§ 3</span> 13 Marcos
      </>
    ),
  },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function SectionHardware() {
  const [vagasLivres, setVagasLivres] = useState(4);
  const [lastTrigger, setLastTrigger] = useState({ ENTRADA: 0, SAIDA: 0 });
  const [packetSeq, setPacketSeq] = useState(42);
  const [skippedRedraws, setSkippedRedraws] = useState(14);
  const [fsmState, setFsmState] = useState<'IDLE' | 'GATE_IN' | 'GATE_OUT' | 'COOLDOWN'>('IDLE');
  const [activeTab, setActiveTab] = useState<HwTab>('arch');
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 2,
      text: '[MQTT] topic="joao/estacionamento/vagas" payload="4"',
      level: 'info',
    },
    {
      id: 1,
      text: '[BOOT] ESP32 DevKit V1 pronto: pausa anti-crosstalk de 5 ms e cooldown de 2 s por sensor ativos.',
      level: 'ok',
    },
  ]);

  const pushLog = (text: string, level: LogEntry['level']) => {
    setLogs((prev) => [{ id: Date.now() + Math.random(), text, level }, ...prev].slice(0, 6));
  };

  const triggerSensor = (direction: 'ENTRADA' | 'SAIDA') => {
    const now = Date.now();
    // Cooldown de 2 s é por sensor; a pausa de 5 ms entre sensores é física (crosstalk) e não aparece como bloqueio.
    if (now - lastTrigger[direction] < COOLDOWN_MS) {
      setFsmState('COOLDOWN');
      setSkippedRedraws((s) => s + 1);
      pushLog(
        `[DEBOUNCE] Pulso ${direction} ignorado: cooldown de 2 s do sensor (anti-repique) ainda ativo.`,
        'warn'
      );
      window.setTimeout(() => setFsmState('IDLE'), 650);
      return;
    }

    setLastTrigger((prev) => ({ ...prev, [direction]: now }));
    setFsmState(direction === 'ENTRADA' ? 'GATE_IN' : 'GATE_OUT');
    window.setTimeout(() => setFsmState('IDLE'), 650);

    if (direction === 'ENTRADA') {
      if (vagasLivres <= 0) {
        setSkippedRedraws((s) => s + 1);
        pushLog(
          `[STATE] Pátio lotado (00/${pad2(TOTAL_VAGAS)} livres). Contagem inalterada; I2C poupado.`,
          'crit'
        );
        return;
      }
    } else if (vagasLivres >= TOTAL_VAGAS) {
      setSkippedRedraws((s) => s + 1);
      pushLog(
        `[STATE] Pátio integralmente livre (${pad2(TOTAL_VAGAS)}/${pad2(TOTAL_VAGAS)}). Saída descartada; I2C poupado.`,
        'warn'
      );
      return;
    }

    const next = direction === 'ENTRADA' ? vagasLivres - 1 : vagasLivres + 1;
    const nextSeq = packetSeq + 1;
    setVagasLivres(next);
    setPacketSeq(nextSeq);
    pushLog(`[MQTT #${nextSeq}] topic="joao/estacionamento/vagas" payload="${next}"`, 'ok');
  };

  const resetBancada = () => {
    setVagasLivres(4);
    setLastTrigger({ ENTRADA: 0, SAIDA: 0 });
    setFsmState('IDLE');
    pushLog(`[RESET] Planta restaurada para 04/${pad2(TOTAL_VAGAS)} vagas livres.`, 'info');
  };

  const ocupadas = TOTAL_VAGAS - vagasLivres;
  const bays = Array.from({ length: TOTAL_VAGAS }, (_, idx) => ({
    code: `V${pad2(idx + 1)}`,
    occupied: idx < ocupadas,
  }));

  const lcdLine1 = `VAGAS LIVRES: ${pad2(vagasLivres)}`;
  const lcdLine2 =
    vagasLivres === 0
      ? 'ESTADO: LOTADO  '
      : fsmState === 'COOLDOWN'
        ? 'COOLDOWN 2000ms '
        : `OCUP:${pad2(ocupadas)} MQTT:OK `;

  return (
    <section className="chapter-band chapter-band--l1" id="pars-i">
      <FolioReveal className="container hardware-split">
        <div className="workbench-folio" role="region" aria-label="Instrumento arquitetônico ESP32">
          <div className="workbench-head">
            <span className="workbench-name">
              <span lang="la">Instrumentum I</span> — Pátio Monitorado e Barramento I2C
            </span>
            <span
              className={`marginalia-stamp ${
                fsmState === 'COOLDOWN'
                  ? 'marginalia-stamp--warn'
                  : fsmState === 'GATE_IN' || fsmState === 'GATE_OUT'
                    ? 'marginalia-stamp--ok'
                    : ''
              }`}
            >
              Estado FSM: {fsmState}
            </span>
          </div>

          {/* Differential I2C 0x27 Character Readout + Telemetry Strip */}
          <div
            className="i2c-readout-bar"
            role="region"
            aria-label="Espelho diferencial do barramento LCD 16x2 I2C"
          >
            <div className="i2c-char-screen">
              <span className="i2c-screen-caption">Barramento I2C 0x27 (GPIO 21 SDA / 22 SCL)</span>
              <code className="i2c-char-line">{lcdLine1}</code>
              <code className="i2c-char-line i2c-char-line--sub">{lcdLine2}</code>
            </div>
            <div className="i2c-metrics-col">
              <div className="register-cell">
                <span className="register-label">Livres / Total</span>
                <strong className="register-value">
                  {pad2(vagasLivres)} / {pad2(TOTAL_VAGAS)}
                </strong>
              </div>
              <div className="register-cell">
                <span className="register-label">Escritas I2C poupadas</span>
                <strong className="register-value register-value--ok">
                  {skippedRedraws} ciclos
                </strong>
              </div>
            </div>
          </div>

          {/* 6-Bay Architectural Parking Floorplan */}
          <div
            className="floorplan-chamber"
            role="region"
            aria-label="Planta de 6 vagas monitoradas"
          >
            <div className="bays-row">
              {bays.slice(0, 3).map((b) => (
                <div
                  key={b.code}
                  className={`parking-bay ${b.occupied ? 'is-occupied' : 'is-free'}`}
                >
                  <span className="bay-id">{b.code}</span>
                  <span className="bay-status">{b.occupied ? 'Ocup.' : 'Livre'}</span>
                </div>
              ))}
            </div>

            <div className="gate-lane">
              <span className={`gate-sensor-tag ${fsmState === 'GATE_IN' ? 'is-pulsing' : ''}`}>
                Canal #1 Entrada (GPIO 4/2)
              </span>
              <span className="lane-divider" aria-hidden="true" />
              <span className={`gate-sensor-tag ${fsmState === 'COOLDOWN' ? 'is-warn' : ''}`}>
                Cooldown 2 s · pausa 5 ms
              </span>
              <span className="lane-divider" aria-hidden="true" />
              <span className={`gate-sensor-tag ${fsmState === 'GATE_OUT' ? 'is-pulsing' : ''}`}>
                Canal #2 Saída (GPIO 26/25)
              </span>
            </div>

            <div className="bays-row">
              {bays.slice(3, 6).map((b) => (
                <div
                  key={b.code}
                  className={`parking-bay ${b.occupied ? 'is-occupied' : 'is-free'}`}
                >
                  <span className="bay-id">{b.code}</span>
                  <span className="bay-status">{b.occupied ? 'Ocup.' : 'Livre'}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="workbench-controls">
            <button
              type="button"
              className="btn-codex btn-codex--primary btn-compact"
              onClick={() => triggerSensor('ENTRADA')}
            >
              Pulso de Entrada (#1)
            </button>
            <button
              type="button"
              className="btn-codex btn-codex--ghost btn-compact"
              onClick={() => triggerSensor('SAIDA')}
            >
              Pulso de Saída (#2)
            </button>
            <button
              type="button"
              className="btn-codex btn-codex--ghost btn-compact"
              onClick={resetBancada}
            >
              Restaurar Pátio
            </button>
          </div>

          <div
            className="log-console"
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-label="Telemetria MQTT do ESP32"
          >
            {logs.map((entry) => (
              <div key={entry.id} className={`log-line log-line--${entry.level}`}>
                {entry.text}
              </div>
            ))}
          </div>
        </div>

        <article className="editorial-column">
          <div className="chapter-marker">
            <span className="chapter-numeral">I</span>
            <div>
              <p className="latin-incipit">
                <span lang="la">Signum ex materia</span> — Firmware C++ e IoT
              </p>
              <h2 className="chapter-heading">Estacionamento Inteligente sobre ESP32</h2>
            </div>
          </div>

          <DossierTabs
            idBase="hw-tabs"
            ariaLabel="Seções do dossiê ESP32"
            tabs={HW_TABS}
            activeId={activeTab}
            onChange={setActiveTab}
            panelClassName="tab-panel"
          >
            {activeTab === 'arch' && (
              <>
                <p>
                  Construído pela <strong>Equipe 13 (Ciência da Computação — UNIFEOB)</strong>, o
                  firmware em C++ converte um <strong>ESP32 DevKit V1</strong> em controlador
                  autônomo de pátio com contagem determinística de <strong>6 vagas</strong> e
                  publicação MQTT em nuvem.
                </p>
                <ul className="folio-list">
                  <li>
                    <strong>Anti-repique e anti-crosstalk:</strong> cada sensor HC-SR04 tem{' '}
                    <em>cooldown</em> de <code>2 s</code> (<code>COOLDOWN_MS = 2000</code>) contra
                    dupla contagem na cancela; já a pausa física entre os dois sensores é de{' '}
                    <code>5 ms</code> (<code>PAUSA_CROSSTALK_US = 5000UL</code>) para que um eco não
                    contamine a leitura do outro.
                  </li>
                  <li>
                    <strong>Escrita I2C diferencial:</strong> o visor LCD 16×2 só recebe comando de
                    redesenho quando o saldo de vagas realmente se altera, zerando cintilação e
                    ruído.
                  </li>
                  <li>
                    <strong>Telemetria MQTT:</strong> <code>WiFiClientSecure</code> na porta{' '}
                    <code>8883</code> rumo ao <strong>HiveMQ Cloud</strong>, publicando o saldo de
                    vagas como inteiro em texto (ex.: <code>"4"</code>) no tópico{' '}
                    <code>joao/estacionamento/vagas</code>. Honestidade técnica: o firmware usa{' '}
                    <code>setInsecure()</code> (cifra o canal, mas não valida o certificado); o
                    próximo passo de hardening é <code>setCACert(ISRG_ROOT_X1)</code>.
                  </li>
                </ul>
              </>
            )}

            {activeTab === 'pins' && (
              <>
                <p>
                  Mapa elétrico dos periféricos ligados ao microcontrolador conforme especificado em{' '}
                  <code>src/main.cpp</code>:
                </p>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Tabela de pinagem GPIO"
                >
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Canal</th>
                        <th>Barramento ESP32</th>
                        <th>Periférico</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>TRIG / ECHO Entrada</td>
                        <td>GPIO 4 / GPIO 2</td>
                        <td>Transdutor HC-SR04 #1</td>
                      </tr>
                      <tr>
                        <td>TRIG / ECHO Saída</td>
                        <td>GPIO 26 / GPIO 25</td>
                        <td>Transdutor HC-SR04 #2</td>
                      </tr>
                      <tr>
                        <td>SDA / SCL (0x27)</td>
                        <td>GPIO 21 / GPIO 22</td>
                        <td>Visor LCD 16×2 I2C</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {activeTab === 'timeline' && (
              <>
                <p>
                  Progressão de engenharia registrada commit a commit no histórico do repositório:
                </p>
                <ul className="folio-list">
                  {ESP32_MILESTONES.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </>
            )}
          </DossierTabs>

          <div className="editorial-actions">
            <a
              className="editorial-link"
              href="https://github.com/joaoheliodev/projeto-pi-estacionamento-inteligente"
              target="_blank"
              rel="noopener noreferrer"
            >
              Inspecionar fonte C++ em github.com/joaoheliodev/projeto-pi-estacionamento-inteligente
            </a>
          </div>
        </article>
      </FolioReveal>
    </section>
  );
}
