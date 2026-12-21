'use client';
// The demo link opens no account and shows no data. There is no guest account
// any more: whoever arrives here reads what the app does and may sign in.
import Link from 'next/link';
import PublicPage from '@/components/legal/PublicPage';
import { useTranslation } from '@/lib/i18n/useTranslation';

export default function DemoPage() {
  const { tr } = useTranslation();
  return (
    <PublicPage
      title={tr('La demo abierta no está disponible', 'The open demo is not available', 'A demo aberta não está disponível')}
      sections={[
        {
          title: tr('Este enlace no abre ninguna cuenta', 'This link does not open any account', 'Este link não abre nenhuma conta'),
          text: [tr(
            'Zefyrio siempre muestra los datos de quien inicia sesión. Para probarla, entra con tu propio correo: la cuenta se crea sola y empieza vacía.',
            'Zefyrio always shows the data of the person signed in. To try it, sign in with your own email: the account is created for you and starts empty.',
            'O Zefyrio sempre mostra os dados de quem entra. Para testar, entre com seu próprio e-mail: a conta é criada automaticamente e começa vazia.')],
        },
        {
          title: tr('Si ya tienes la sesión abierta', 'If you are already signed in', 'Se você já está conectado'),
          text: [tr(
            'Al continuar verás tu cuenta real, con tus vuelos, drones y documentos. No es un entorno de prueba: lo que cambies o borres se guarda.',
            'If you continue you will see your real account, with your flights, drones and documents. It is not a test environment: what you change or delete is saved.',
            'Ao continuar você verá sua conta real, com seus voos, drones e documentos. Não é um ambiente de teste: o que você alterar ou excluir fica salvo.')],
        },
      ]}
    >
      <Link href="/login" className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-xl font-semibold" style={{ background: 'var(--z-cyan)', color: '#ffffff' }}>
        {tr('Continuar con mi cuenta', 'Continue with my account', 'Continuar com minha conta')}
      </Link>
    </PublicPage>
  );
}
