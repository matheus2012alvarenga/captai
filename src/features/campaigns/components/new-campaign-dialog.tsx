"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarClock, Check, ChevronDown, Loader2, MessageSquareReply, Rocket, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { AssistantReply } from "@/features/assistant/types";
import { titleCase } from "@/features/companies/format";
import { FOLLOWUPS_PADRAO } from "@/features/messages/templates";
import { useChannels } from "@/features/whatsapp/components/channels-provider";
import { limiteEfetivo } from "@/features/whatsapp/limits";
import { STATUS_INFO, TONE_DOT, formatNumero } from "@/features/whatsapp/types";
import { cn } from "@/lib/utils";
import { createCampaign, getCampaignSetup } from "../actions";
import { DIAS_SEMANA, JANELA_PADRAO, RITMO_PADRAO } from "../schemas";

type Result = Extract<AssistantReply, { kind: "result" }>;
const fmtN = (n: number) => n.toLocaleString("pt-BR");
const inputCls =
  "h-9 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-danger";

export function NewCampaignDialog({ open, onOpenChange, reply, templates }: { open: boolean; onOpenChange: (o: boolean) => void; reply: Result; templates: string[] }) {
  const router = useRouter();
  const { instances, openConnect } = useChannels();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [setup, setSetup] = useState<{ usadas: number; limite: number; aviso: boolean; ativas: number; maxAtivas: number } | null>(null);

  const disponiveis = instances.filter((i) => i.status !== "removing" && i.status !== "logout");
  const [nome, setNome] = useState(`${reply.nichoNome} · ${reply.bairros[0] ? titleCase(reply.bairros[0]) : reply.cidade}`);
  const [quantidade, setQuantidade] = useState(Math.min(reply.total, 200));
  const [instanceIds, setInstanceIds] = useState<string[]>(() => disponiveis.filter((i) => i.status === "connected").map((i) => i.id).slice(0, 5));
  const [followups, setFollowups] = useState(FOLLOWUPS_PADRAO.map((f) => ({ ...f, ativo: true })));
  const [janela, setJanela] = useState(JANELA_PADRAO);
  const [ritmo, setRitmo] = useState(RITMO_PADRAO);
  const [excluirAbordadas, setExcluirAbordadas] = useState(true);
  const [semSite, setSemSite] = useState(reply.context.semSite);
  const [avancado, setAvancado] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    void getCampaignSetup().then((r) => r.ok && setSetup(r.data));
  }, [open]);

  // Sem número escolhido e apareceu um conectado → marca
  useEffect(() => {
    if (instanceIds.length === 0) {
      const c = disponiveis.find((i) => i.status === "connected");
      if (c) setInstanceIds([c.id]);
    }
  }, [disponiveis, instanceIds.length]);

  const restante = setup ? Math.max(0, setup.limite - setup.usadas) : reply.total;
  const maximo = Math.max(1, Math.min(reply.total, restante, 5000));
  const qtd = Math.min(quantidade, maximo);

  // Estimativa de dias: limite diário (aquecimento) x capacidade da janela de horário
  const estimativa = useMemo(() => {
    const escolhidas = disponiveis.filter((i) => instanceIds.includes(i.id));
    if (!escolhidas.length) return null;
    const [hi, mi] = janela.inicio.split(":").map(Number);
    const [hf, mf] = janela.fim.split(":").map(Number);
    const minutos = Math.max(0, (hf! * 60 + mf!) - (hi! * 60 + mi!));
    const medio = (ritmo.intervaloMin + ritmo.intervaloMax) / 2 + 6; // + "digitando…"
    const porLote = ritmo.lote * medio + 22.5 * 60; // pausa média entre lotes
    const capJanela = Math.floor((minutos * 60) / (porLote / ritmo.lote));
    let restantes = qtd;
    let dias = 0;
    const hoje = new Date();
    while (restantes > 0 && dias < 365) {
      const d = new Date(hoje.getTime() + dias * 86_400_000);
      const iso = ((d.getDay() + 6) % 7) + 1;
      if (janela.dias.includes(iso)) {
        for (const i of escolhidas) restantes -= Math.min(capJanela, limiteEfetivo({ ...i, conectado_em: i.conectado_em ?? new Date().toISOString() }, d));
      }
      dias++;
    }
    return { dias, porDia: escolhidas.reduce((s, i) => s + Math.min(capJanela, limiteEfetivo({ ...i, conectado_em: i.conectado_em ?? new Date().toISOString() })), 0) };
  }, [disponiveis, instanceIds, janela, ritmo, qtd]);

  const submit = () =>
    start(async () => {
      const r = await createCampaign({
        nome,
        context: { ...reply.context, semSite },
        templates,
        followups,
        janela,
        instanceIds,
        quantidade: qtd,
        lote: ritmo.lote,
        intervaloMin: ritmo.intervaloMin,
        intervaloMax: ritmo.intervaloMax,
        excluirAbordadas,
      });
      if (!r.ok) {
        setErrors(r.fieldErrors ?? {});
        toast.error(r.error);
        return;
      }
      toast.success(`Campanha criada: ${fmtN(r.data.total)} empresas na fila`, {
        description: r.data.total < qtd ? "Algumas foram puladas (telefone repetido ou já abordadas)." : "Os envios começam dentro do horário escolhido.",
      });
      onOpenChange(false);
      router.push("/app/campanhas");
    });

  const toggleDia = (n: number) => setJanela((j) => ({ ...j, dias: j.dias.includes(n) ? j.dias.filter((x) => x !== n) : [...j.dias, n].sort() }));
  const err = (k: string) => errors[k];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto bg-white p-0 sm:max-w-2xl">
        <div className="border-b border-line p-5 sm:p-6">
          <DialogTitle className="text-xl font-bold tracking-tight text-ink">Nova campanha</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-ink-muted">
            {reply.nichoNome} em {reply.bairros.length ? `${reply.bairros.slice(0, 3).map(titleCase).join(", ")} · ` : ""}
            {reply.cidade} · {templates.length} {templates.length === 1 ? "mensagem" : "variações de mensagem"}
          </DialogDescription>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          {setup && setup.ativas >= setup.maxAtivas && (
            <Alert>Você já tem {setup.ativas} campanhas ativas (máximo do plano). Conclua ou cancele uma para criar outra.</Alert>
          )}

          {/* Nome e quantidade */}
          <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
            <Field label="Nome da campanha" error={err("nome")}>
              <input className={cn(inputCls, "w-full")} value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} aria-invalid={!!err("nome")} />
            </Field>
            <Field label="Quantas empresas" error={err("quantidade")}>
              <input
                type="number"
                min={1}
                max={maximo}
                className={cn(inputCls, "w-full tabular-nums")}
                value={qtd}
                onChange={(e) => setQuantidade(Math.max(1, Math.min(maximo, Number(e.target.value) || 1)))}
              />
            </Field>
          </div>
          <div className="-mt-3 space-y-1.5">
            <input
              type="range"
              min={1}
              max={maximo}
              value={qtd}
              onChange={(e) => setQuantidade(Number(e.target.value))}
              aria-label="Quantidade de empresas"
              className="w-full accent-[var(--color-brand)]"
            />
            <p className={cn("text-xs", setup?.aviso ? "text-amber-700" : "text-ink-muted")}>
              {fmtN(reply.total)} encontradas.
              {setup && (
                <>
                  {" "}
                  Você usou {fmtN(setup.usadas)} de {fmtN(setup.limite)} empresas este mês
                  {setup.aviso ? " — está chegando no limite do plano." : "."}
                </>
              )}{" "}
              Telefones repetidos (ex.: do contador) entram uma vez só.
            </p>
          </div>

          {/* Números */}
          <Section icon={<Smartphone className="size-4" />} title="Enviar pelos números" error={err("instanceIds")}>
            {disponiveis.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-line p-3 text-sm">
                <span className="text-ink-muted">Nenhum WhatsApp conectado ainda.</span>
                <Button size="sm" variant="outline" onClick={() => openConnect()}>
                  Conectar WhatsApp
                </Button>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {disponiveis.map((i) => {
                  const on = instanceIds.includes(i.id);
                  return (
                    <button
                      key={i.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setInstanceIds((ids) => (on ? ids.filter((x) => x !== i.id) : [...ids, i.id]))}
                      className={cn("flex items-center gap-3 rounded-lg border p-3 text-left text-sm transition-colors", on ? "border-brand bg-brand-soft/50" : "border-line hover:border-[#D4D4D8]")}
                    >
                      <span className={cn("grid size-4 shrink-0 place-items-center rounded border", on ? "border-brand bg-brand text-white" : "border-[#C9C9CE]")}>{on && <Check className="size-3" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{i.nome}</span>
                        <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                          <span className={cn("size-1.5 rounded-full", TONE_DOT[STATUS_INFO[i.status].tone])} />
                          {i.status === "connected" ? `${formatNumero(i.numero)} · até ${limiteEfetivo(i)}/dia hoje` : STATUS_INFO[i.status].label}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {instanceIds.some((id) => disponiveis.find((i) => i.id === id)?.status !== "connected") && (
              <p className="mt-2 text-xs text-amber-700">Números desconectados entram na fila e começam a enviar quando você conectar.</p>
            )}
          </Section>

          {/* Follow-ups */}
          <Section icon={<MessageSquareReply className="size-4" />} title="Follow-ups automáticos" hint="Só para quem não respondeu">
            <div className="space-y-3">
              {followups.map((f, i) => (
                <div key={i} className="rounded-lg border border-line p-3">
                  <label className="flex flex-wrap items-center gap-2 text-sm text-ink">
                    <Switch checked={f.ativo} onCheckedChange={(v) => setFollowups((l) => l.map((x, j) => (j === i ? { ...x, ativo: Boolean(v) } : x)))} className="data-checked:bg-brand" />
                    Follow-up {i + 1}: depois de
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={f.dias}
                      disabled={!f.ativo}
                      onChange={(e) => setFollowups((l) => l.map((x, j) => (j === i ? { ...x, dias: Math.max(1, Math.min(30, Number(e.target.value) || 1)) } : x)))}
                      className={cn(inputCls, "h-8 w-16 text-center tabular-nums")}
                      aria-label={`Dias até o follow-up ${i + 1}`}
                    />
                    dias sem resposta
                  </label>
                  {f.ativo && (
                    <>
                      <textarea
                        value={f.template}
                        rows={3}
                        onChange={(e) => setFollowups((l) => l.map((x, j) => (j === i ? { ...x, template: e.target.value } : x)))}
                        aria-invalid={!!err(`followups.${i}.template`)}
                        aria-label={`Texto do follow-up ${i + 1}`}
                        className="mt-2 w-full resize-y rounded-lg border border-line bg-white p-2.5 font-mono text-xs leading-relaxed text-ink outline-none focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-danger"
                      />
                      {err(`followups.${i}.template`) && <p className="text-xs text-danger">{err(`followups.${i}.template`)}</p>}
                    </>
                  )}
                </div>
              ))}
            </div>
          </Section>

          {/* Horário */}
          <Section icon={<CalendarClock className="size-4" />} title="Horário de envio" hint="Horário de Brasília" error={err("janela.dias") ?? err("janela.fim")}>
            <div className="flex flex-wrap items-center gap-2">
              {DIAS_SEMANA.map((d) => (
                <button
                  key={d.n}
                  type="button"
                  aria-pressed={janela.dias.includes(d.n)}
                  onClick={() => toggleDia(d.n)}
                  className={cn(
                    "h-8 min-w-11 rounded-full border px-2.5 text-sm transition-colors",
                    janela.dias.includes(d.n) ? "border-brand bg-brand-soft text-brand" : "border-line bg-white text-ink-muted hover:text-ink",
                  )}
                >
                  {d.curto}
                </button>
              ))}
              <span className="ml-auto flex items-center gap-2 text-sm text-ink-muted">
                das
                <input type="time" value={janela.inicio} onChange={(e) => setJanela((j) => ({ ...j, inicio: e.target.value }))} className={cn(inputCls, "h-8 w-[110px]")} aria-label="Início" />
                às
                <input type="time" value={janela.fim} onChange={(e) => setJanela((j) => ({ ...j, fim: e.target.value }))} className={cn(inputCls, "h-8 w-[110px]")} aria-label="Fim" />
              </span>
            </div>
          </Section>

          {/* Só sem site */}
          <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm text-ink">
            <Switch checked={semSite} onCheckedChange={(v) => setSemSite(Boolean(v))} className="mt-0.5 data-checked:bg-brand" />
            <span>
              <span className="font-medium">Pular empresas que já têm site</span>
              <span className="block text-xs text-ink-muted">
                Verificamos de graça (domínio do e-mail e do nome da empresa) antes da 1ª mensagem. Quem tem site fica no CRM com a tag &ldquo;tem site&rdquo;.
              </span>
            </span>
          </label>

          {/* Ritmo / anti-bloqueio */}
          <div className="rounded-xl border border-line">
            <button type="button" onClick={() => setAvancado((a) => !a)} aria-expanded={avancado} className="flex w-full items-center gap-2 p-3 text-left text-sm font-medium text-ink">
              <ShieldCheck className="size-4 text-success" />
              Proteção anti-bloqueio
              <span className="ml-1 font-normal text-ink-muted">
                · lotes de {ritmo.lote}, {ritmo.intervaloMin}–{ritmo.intervaloMax}s entre mensagens, aquecimento do número
              </span>
              <ChevronDown className={cn("ml-auto size-4 text-ink-muted transition-transform", avancado && "rotate-180")} />
            </button>
            {avancado && (
              <div className="grid gap-3 border-t border-line p-3 sm:grid-cols-3">
                <Num label="Mensagens por lote" value={ritmo.lote} min={5} max={200} onChange={(n) => setRitmo((r) => ({ ...r, lote: n }))} />
                <Num label="Intervalo mínimo (s)" value={ritmo.intervaloMin} min={20} max={900} onChange={(n) => setRitmo((r) => ({ ...r, intervaloMin: n }))} error={err("intervaloMin")} />
                <Num label="Intervalo máximo (s)" value={ritmo.intervaloMax} min={20} max={1800} onChange={(n) => setRitmo((r) => ({ ...r, intervaloMax: n }))} error={err("intervaloMax")} />
                <label className="flex items-center gap-2 text-sm text-ink sm:col-span-3">
                  <Switch checked={excluirAbordadas} onCheckedChange={(v) => setExcluirAbordadas(Boolean(v))} className="data-checked:bg-brand" />
                  Não repetir empresas que já receberam mensagem em outras campanhas
                </label>
                <p className="text-xs text-ink-muted sm:col-span-3">
                  Número novo começa com 20 mensagens/dia e sobe 10 por dia. Entre lotes há uma pausa de 15–30 min, e antes de cada envio aparece &ldquo;digitando…&rdquo;. Se muitas mensagens falharem, a campanha pausa sozinha.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white/95 p-4 backdrop-blur sm:px-6">
          <p className="text-xs text-ink-muted">
            {estimativa ? (
              <>
                ≈ <strong className="text-ink">{estimativa.porDia}/dia</strong> agora · termina em cerca de <strong className="text-ink">{estimativa.dias} {estimativa.dias === 1 ? "dia" : "dias"}</strong>
              </>
            ) : (
              "Escolha um número para calcular o prazo."
            )}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={pending || instanceIds.length === 0 || (setup !== null && setup.ativas >= setup.maxAtivas) || restante <= 0} className="bg-brand text-white hover:bg-brand-hover">
              {pending ? <Loader2 className="animate-spin" /> : <Rocket />} Iniciar com {fmtN(qtd)} empresas
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
      {error && <span className="block text-xs text-danger">{error}</span>}
    </label>
  );
}

function Section({ icon, title, hint, error, children }: { icon: React.ReactNode; title: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <span className="text-ink-muted">{icon}</span> {title}
        {hint && <span className="font-normal text-ink-muted">· {hint}</span>}
      </h3>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </section>
  );
}

function Num({ label, value, min, max, onChange, error }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; error?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs text-ink-muted">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        className={cn(inputCls, "w-full tabular-nums")}
        aria-invalid={!!error}
      />
      {error && <span className="block text-xs text-danger">{error}</span>}
    </label>
  );
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {children}
    </p>
  );
}
