import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/common/BrandLogo';

export function NotFoundPage() {
  return (
    <main className="grid min-h-svh place-items-center bg-[#f4f5f0] p-6">
      <div className="w-full max-w-md rounded-[18px] border border-[#e3e7df] bg-white p-7 text-center">
        <div className="mb-4 flex justify-center">
          <BrandLogo dark={false} />
        </div>
        <h1 className="text-2xl font-bold tracking-[-0.6px] text-[#172e2a]">
          Página no encontrada
        </h1>
        <p className="mt-2 text-sm text-[#72817a]">
          La ruta solicitada no existe o fue movida.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-[44px] items-center rounded-[10px] bg-[#143c35] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#245d4f]"
        >
          Volver al portal
        </Link>
      </div>
    </main>
  );
}
