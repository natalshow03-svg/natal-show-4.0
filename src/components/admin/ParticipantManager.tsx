import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  KeyRound,
  Pencil,
  QrCode,
  RefreshCw,
  Trash2,
  Unlink,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { isPresenterParticipant, normalizeNameKey } from '../../config/attractions';
import { PRESET_ROSTER } from '../../data/roster';
import type {
  Participant,
  QuizClaimRecord,
  QuizPinRecord,
  QuizUserLockRecord,
} from '../../types/natalShow';
import { Avatar } from '../common/Avatar';
import type { ConfirmDialogState } from '../common/ConfirmActionModal';

interface ParticipantManagerProps {
  participants: Participant[];
  quizPins: QuizPinRecord[];
  quizClaims: QuizClaimRecord[];
  quizUserLocks: QuizUserLockRecord[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setNotice: (msg: string) => void;
  askConfirm: (dialog: Omit<ConfirmDialogState, 'open'>) => void;
}

function generatePinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const rawUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      el.src = rawUrl;
    });
    const maxDim = 420;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Falha ao processar a imagem.');
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}

export const ParticipantManager: React.FC<ParticipantManagerProps> = ({
  participants,
  quizPins,
  quizClaims,
  quizUserLocks,
  busy,
  setBusy,
  setNotice,
  askConfirm,
}) => {
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState('');
  const [isPresenter, setIsPresenter] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrPreviewPid, setQrPreviewPid] = useState<string | null>(null);

  const pinByPid = useMemo(() => {
    const map = new Map<string, QuizPinRecord>();
    quizPins.forEach((p) => map.set(p.participantId, p));
    return map;
  }, [quizPins]);

  const claimByPid = useMemo(() => {
    const map = new Map<string, QuizClaimRecord>();
    quizClaims.forEach((c) => map.set(c.participantId, c));
    return map;
  }, [quizClaims]);

  const competitiveParticipants = useMemo(
    () => participants.filter((p) => !isPresenterParticipant(p)),
    [participants]
  );

  function buildPortalLink(participantId: string, accessCode?: string) {
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams({ participar: '1', pid: participantId });
    if (accessCode) params.set('code', accessCode);
    return `${base}?${params.toString()}`;
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (dataUrl.length > 350000) {
        throw new Error('A imagem continuou muito grande após a compressão.');
      }
      setPhoto(dataUrl);
      setNotice('Foto carregada e otimizada.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao carregar foto.');
    } finally {
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) return;
    const cleanPhoto = photo.trim();
    if (cleanPhoto.length > 400000) {
      setNotice('O endereço ou arquivo da foto excede o limite permitido.');
      return;
    }

    const presenterFlag = isPresenter || normalizeNameKey(cleanName) === 'MARCOSTRINDADE';
    setBusy(true);
    try {
      if (editingId) {
        await setDoc(
          doc(db, 'participants', editingId),
          {
            name: cleanName,
            photoUrl: cleanPhoto,
            active: true,
            isPresenter: presenterFlag,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
        setNotice('Participante atualizado com sucesso.');
      } else {
        const created = await addDoc(collection(db, 'participants'), {
          name: cleanName,
          photoUrl: cleanPhoto,
          active: true,
          isPresenter: presenterFlag,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (!presenterFlag) {
          await setDoc(doc(db, 'quizPins', created.id), {
            participantId: created.id,
            participantName: cleanName,
            accessCode: generatePinCode(),
            updatedAt: serverTimestamp(),
          });
        }
        setNotice('Participante cadastrado com PIN de acesso ao Quiz.');
      }
      setName('');
      setPhoto('');
      setIsPresenter(false);
      setEditingId(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'participants');
    } finally {
      setBusy(false);
    }
  }

  async function completeRoster() {
    setBusy(true);
    try {
      const snapshot = await getDocs(collection(db, 'participants'));
      const norm = (value: string) => {
        const key = normalizeNameKey(value);
        return key === 'MARIAPRETA' ? 'MARIA' : key;
      };

      for (const person of PRESET_ROSTER) {
        const matches = snapshot.docs.filter((d) => norm(d.data()?.name) === person.key);
        if (matches.length > 1) {
          throw new Error(
            `Existem cadastros duplicados para ${person.name}. Remova a duplicidade antes de completar a lista.`
          );
        }
      }

      const batch = writeBatch(db);
      let created = 0;
      let updated = 0;

      for (const person of PRESET_ROSTER) {
        const matches = snapshot.docs.filter((d) => norm(d.data()?.name) === person.key);
        if (matches.length === 1) {
          const existing = matches[0];
          const targetName = existing.data()?.name || person.name;
          batch.set(
            existing.ref,
            {
              name: targetName,
              active: true,
              isPresenter: person.isPresenter,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          if (!person.isPresenter && !pinByPid.has(existing.id)) {
            batch.set(doc(db, 'quizPins', existing.id), {
              participantId: existing.id,
              participantName: targetName,
              accessCode: generatePinCode(),
              updatedAt: serverTimestamp(),
            });
          }
          updated += 1;
        } else {
          const newRef = doc(collection(db, 'participants'));
          batch.set(newRef, {
            name: person.name,
            photoUrl: '',
            active: true,
            isPresenter: person.isPresenter,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (!person.isPresenter) {
            batch.set(doc(db, 'quizPins', newRef.id), {
              participantId: newRef.id,
              participantName: person.name,
              accessCode: generatePinCode(),
              updatedAt: serverTimestamp(),
            });
          }
          created += 1;
        }
      }

      await batch.commit();
      setNotice(
        `Lista oficial sincronizada: ${created} novo(s) e ${updated} atualizado(s). Marcos Trindade permanece fora dos sorteios.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao completar a lista.');
    } finally {
      setBusy(false);
    }
  }

  async function ensureAllQuizPins() {
    setBusy(true);
    try {
      const batch = writeBatch(db);
      let generated = 0;
      for (const person of competitiveParticipants) {
        if (!pinByPid.has(person.id)) {
          batch.set(doc(db, 'quizPins', person.id), {
            participantId: person.id,
            participantName: person.name,
            accessCode: generatePinCode(),
            updatedAt: serverTimestamp(),
          });
          generated += 1;
        }
      }
      if (generated === 0) {
        setNotice('Todos os participantes competitivos já possuem PIN de acesso ao Quiz.');
      } else {
        await batch.commit();
        setNotice(`${generated} PIN(s) de acesso gerados para o Quiz.`);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao gerar PINs.');
    } finally {
      setBusy(false);
    }
  }

  async function regeneratePin(person: Participant) {
    setBusy(true);
    try {
      await setDoc(doc(db, 'quizPins', person.id), {
        participantId: person.id,
        participantName: person.name,
        accessCode: generatePinCode(),
        updatedAt: serverTimestamp(),
      });
      setNotice(`Novo PIN gerado para ${person.name}.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Erro ao renovar PIN.');
    } finally {
      setBusy(false);
    }
  }

  async function releaseClaim(person: Participant, claim: QuizClaimRecord) {
    askConfirm({
      title: `Liberar vínculo de ${person.name}?`,
      message:
        'Isso desvincula a conta Google atual deste participante para que ele possa entrar em outro celular usando seu PIN pessoal.',
      confirmLabel: 'Liberar vínculo',
      danger: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          const matchingLocks = quizUserLocks.filter(
            (l) => l.uid === claim.uid || l.participantId === person.id
          );
          const batch = writeBatch(db);
          batch.delete(doc(db, 'quizClaims', person.id));
          matchingLocks.forEach((l) => batch.delete(doc(db, 'quizUserLocks', l.uid)));
          await batch.commit();
          setNotice(`Vínculo de ${person.name} liberado.`);
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro ao liberar vínculo.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  function handleDeleteParticipant(person: Participant) {
    askConfirm({
      title: `Remover ${person.name}?`,
      message:
        'O participante sairá da lista ativa e dos próximos sorteios, preservando qualquer pontuação já confirmada no ranking.',
      confirmLabel: 'Remover participante',
      danger: true,
      onConfirm: async () => {
        setBusy(true);
        try {
          await setDoc(
            doc(db, 'participants', person.id),
            {
              active: false,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          if (editingId === person.id) {
            setEditingId(null);
            setName('');
            setPhoto('');
            setIsPresenter(false);
          }
          setNotice(`${person.name} removido da lista ativa. Pontos preservados.`);
        } catch (err) {
          setNotice(err instanceof Error ? err.message : 'Erro ao remover participante.');
        } finally {
          setBusy(false);
        }
      },
    });
  }

  async function copyPersonalLink(pid: string, code?: string) {
    const url = buildPortalLink(pid, code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(pid);
      window.setTimeout(() => setCopiedId((prev) => (prev === pid ? null : prev)), 2200);
      setNotice('Link pessoal com PIN copiado.');
    } catch {
      setNotice('Copie o link exibido no QR Code.');
    }
  }

  const qrPreviewPerson = participants.find((p) => p.id === qrPreviewPid);
  const qrPreviewPin = qrPreviewPid ? pinByPid.get(qrPreviewPid) : undefined;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 surface-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
                Elenco Oficial
              </p>
              <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
                {editingId ? 'Editar Participante' : 'Cadastrar Participante'}
              </h2>
            </div>
            <span className="text-xs font-mono-code tabular-nums text-[#f0d58b] font-semibold">
              {participants.length} ativo(s)
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs text-[#b6c4be] mb-1">Nome completo</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                placeholder="Ex.: Alessandra"
                required
                className="w-full rounded-xl bg-[#071915] border border-white/15 px-3.5 py-2.5 text-sm text-[#f7f2e6] placeholder:text-white/30 focus:outline-none focus:border-[#d8b45a]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#b6c4be] mb-1">
                Foto (URL ou enviar arquivo)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={photo}
                  onChange={(e) => setPhoto(e.target.value)}
                  placeholder="https://... ou carregue abaixo"
                  className="flex-1 rounded-xl bg-[#071915] border border-white/15 px-3.5 py-2.5 text-sm text-[#f7f2e6] placeholder:text-white/30 focus:outline-none focus:border-[#d8b45a]"
                />
                <label className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#f7f2e6] flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-4 h-4 text-[#d8b45a]" />
                  <span>Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[#c8d4ce] pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPresenter}
                onChange={(e) => setIsPresenter(e.target.checked)}
                className="rounded border-white/25 bg-[#071915] accent-[#d8b45a]"
              />
              <span>Apresentador (excluído automaticamente de todos os sorteios e Quiz)</span>
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={busy || !name.trim()}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#d8b45a] text-[#051613] font-bold text-sm hover:bg-[#f0d58b] transition-colors cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" />
                <span>{editingId ? 'Salvar alterações' : 'Adicionar participante'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setName('');
                    setPhoto('');
                    setIsPresenter(false);
                  }}
                  className="px-4 py-3 rounded-xl border border-white/15 bg-white/5 text-sm font-semibold text-[#f7f2e6] hover:bg-white/10 cursor-pointer"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>

          <div className="mt-5 pt-5 border-t border-white/10 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={completeRoster}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#d8b45a]/40 bg-[#d8b45a]/10 text-xs font-bold text-[#f0d58b] hover:bg-[#d8b45a]/20 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Users className="w-4 h-4" />
              <span>Completar lista (14)</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={ensureAllQuizPins}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-[#f7f2e6] hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4 text-[#d8b45a]" />
              <span>Gerar PINs do Quiz</span>
            </button>
          </div>
        </section>

        <section className="lg:col-span-7 surface-card rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#d8b45a] font-bold">
                Participantes & Segurança do Quiz
              </p>
              <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">
                Lista de Participantes e PINs
              </h2>
            </div>
            <span className="text-xs text-[#b6c4be]">
              {competitiveParticipants.length} competidor(es) · PIN pessoal protege contra falsidade
            </span>
          </div>

          {participants.length === 0 ? (
            <div className="inset-card rounded-xl p-8 text-center">
              <p className="text-sm text-[#b6c4be]">
                Nenhum participante cadastrado ainda. Use o botão{' '}
                <strong className="text-[#f0d58b]">Completar lista (14)</strong> ou adicione manualmente.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {participants.map((person) => {
                const presenter = isPresenterParticipant(person);
                const pin = pinByPid.get(person.id);
                const claim = claimByPid.get(person.id);
                return (
                  <div
                    key={person.id}
                    className="inset-card rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={person.name} photoUrl={person.photoUrl} sizeClass="w-10 h-10" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-[#f7f2e6] truncate">
                            {person.name}
                          </span>
                          {presenter ? (
                            <span className="text-[11px] uppercase tracking-wider text-[#d8b45a] font-bold">
                              · Apresentador (fora dos sorteios)
                            </span>
                          ) : (
                            <span className="text-[11px] font-mono-code tabular-nums text-[#b6c4be]">
                              · PIN:{' '}
                              <strong className="text-[#f0d58b]">
                                {pin?.accessCode || 'Pendente'}
                              </strong>
                              {claim ? ' · Vinculado' : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {!presenter && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => regeneratePin(person)}
                            title="Gerar novo PIN"
                            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#f7f2e6] cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          {pin && (
                            <>
                              <button
                                type="button"
                                onClick={() => copyPersonalLink(person.id, pin.accessCode)}
                                title="Copiar link pessoal com PIN"
                                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#f7f2e6] flex items-center gap-1 cursor-pointer"
                              >
                                {copiedId === person.id ? (
                                  <Check className="w-3.5 h-3.5 text-[#48c78e]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-[#d8b45a]" />
                                )}
                                <span>Link</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setQrPreviewPid((prev) =>
                                    prev === person.id ? null : person.id
                                  )
                                }
                                title="Exibir QR pessoal"
                                className="px-2.5 py-1.5 rounded-lg bg-[#d8b45a]/15 hover:bg-[#d8b45a]/25 text-xs font-semibold text-[#f0d58b] flex items-center gap-1 cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>QR</span>
                              </button>
                            </>
                          )}
                          {claim && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => releaseClaim(person, claim)}
                              title="Liberar vínculo Google do dispositivo"
                              className="px-2.5 py-1.5 rounded-lg bg-[#a62c38]/20 hover:bg-[#a62c38]/35 text-xs font-semibold text-[#ffb3ba] flex items-center gap-1 cursor-pointer"
                            >
                              <Unlink className="w-3.5 h-3.5" />
                              <span>Liberar</span>
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setEditingId(person.id);
                          setName(person.name);
                          setPhoto(person.photoUrl || '');
                          setIsPresenter(presenter);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        title="Editar"
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#f7f2e6] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteParticipant(person)}
                        title="Remover"
                        className="p-2 rounded-lg bg-[#a62c38]/20 hover:bg-[#a62c38]/35 text-xs text-[#ffb3ba] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {qrPreviewPerson && qrPreviewPin && (
            <div className="mt-5 inset-card rounded-xl p-5 flex flex-col sm:flex-row items-center gap-5 border border-[#d8b45a]/40">
              <div className="bg-white p-3 rounded-xl shrink-0">
                <QRCodeSVG
                  value={buildPortalLink(qrPreviewPerson.id, qrPreviewPin.accessCode)}
                  size={136}
                />
              </div>
              <div className="text-center sm:text-left">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#d8b45a] font-bold">
                  Acesso individual ao Quiz
                </p>
                <h3 className="font-display text-xl font-bold text-[#f7f2e6]">
                  {qrPreviewPerson.name}
                </h3>
                <p className="text-sm text-[#c8d4ce] mt-1">
                  PIN pessoal:{' '}
                  <strong className="font-mono-code text-[#f0d58b] tracking-wider">
                    {qrPreviewPin.accessCode}
                  </strong>
                </p>
                <p className="text-xs text-[#9fb1aa] mt-1.5 break-all">
                  {buildPortalLink(qrPreviewPerson.id, qrPreviewPin.accessCode)}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
