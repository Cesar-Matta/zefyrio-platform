'use client';

// Public page (no sign-in needed) explaining how to delete a ZEFYRIO account and
// its data. Google Play requires this web link in the store listing.
import { useTranslation } from '@/lib/i18n/useTranslation';

export default function DeleteAccountInfoPage() {
  const { tr } = useTranslation();

  return (
    <main className="flex-1 min-h-0 overflow-y-auto select-text px-5 py-10 flex justify-center items-start" style={{ background: 'var(--z-bg)', color: 'var(--z-text)' }}>
      <article className="w-full max-w-xl flex flex-col gap-5 pb-10 text-[15px] leading-relaxed">
        <header>
          <p className="text-[12px] font-semibold tracking-widest" style={{ color: 'var(--z-cyan)' }}>ZEFYRIO · NODYT LLC</p>
          <h1 className="mt-1 text-[26px] font-bold">
            {tr('Eliminar tu cuenta y tus datos', 'Delete your account and data', 'Excluir sua conta e seus dados')}
          </h1>
        </header>

        <section>
          <h2 className="text-[17px] font-semibold">{tr('Solicitar eliminación', 'Request deletion', 'Solicitar exclusão')}</h2>
          <p className="mt-2">
            {tr(
              'Escribe a support@nodyt.com desde el correo de tu cuenta con el asunto «Eliminar mi cuenta». Confirmamos tu identidad y borramos la cuenta en un plazo máximo de 30 días.',
              'Write to support@nodyt.com from your account email with the subject "Delete my account". We confirm your identity and delete the account within 30 days at most.',
              'Escreva para support@nodyt.com a partir do e-mail da sua conta com o assunto «Excluir minha conta». Confirmamos sua identidade e excluímos a conta em até 30 dias.',
            )}
          </p>
        </section>

        <section>
          <h2 className="text-[17px] font-semibold">{tr('Qué se borra', 'What is deleted', 'O que é excluído')}</h2>
          <p className="mt-2">
            {tr(
              'Tu cuenta, perfil de piloto, vuelos y bitácora, drones, baterías, documentos, fotos y archivos, lugares favoritos, ajustes, notificaciones, tickets de soporte y registros de uso.',
              'Your account, pilot profile, flights and logbook, drones, batteries, documents, photos and files, favorite places, settings, notifications, support tickets and usage records.',
              'Sua conta, perfil de piloto, voos e diário de bordo, drones, baterias, documentos, fotos e arquivos, locais favoritos, ajustes, notificações, chamados de suporte e registros de uso.',
            )}
          </p>
        </section>

        <section>
          <h2 className="text-[17px] font-semibold">{tr('Qué se conserva y por qué', 'What is kept and why', 'O que é mantido e por quê')}</h2>
          <ul className="mt-2 list-disc pl-5 flex flex-col gap-1">
            <li>{tr('Registros de pagos: la ley contable y fiscal obliga a guardarlos.', 'Payment records: accounting and tax law require us to keep them.', 'Registros de pagamento: a lei contábil e fiscal exige guardá-los.')}</li>
            <li>{tr('Reportes con QR ya entregados a terceros: siguen verificándose con los datos impresos en ellos (por ejemplo, nombre y licencia del piloto), sin vínculo a tu cuenta.', 'QR reports already handed to third parties: they keep verifying with the data printed on them (for example, pilot name and license), with no link to your account.', 'Relatórios com QR já entregues a terceiros: continuam verificáveis com os dados impressos neles (por exemplo, nome e licença do piloto), sem vínculo com sua conta.')}</li>
            <li>{tr('Registro de seguridad de acciones de administración.', 'Security log of administrator actions.', 'Registro de segurança das ações de administração.')}</li>
          </ul>
        </section>

        <footer className="text-[13px]" style={{ color: 'var(--z-muted)' }}>
          NODYT LLC · 7901 4th St N, Ste 300, St. Petersburg, FL 33702, USA · contact@nodyt.com
        </footer>
      </article>
    </main>
  );
}
