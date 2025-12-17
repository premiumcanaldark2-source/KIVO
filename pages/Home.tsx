import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Cloud, FileText, LogIn } from 'lucide-react';

const APP_NAME = "KIVO";

const Home: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-slate-50">
      <div className="max-w-md w-full flex flex-col items-center text-center space-y-8">
        
        {/* Logo / Brand */}
        <div className="flex flex-col items-center">
          <div className="relative flex items-center justify-center w-28 h-28 rounded-3xl bg-[#084CFF] text-white shadow-2xl shadow-blue-200 mb-4">
            {/* Cloud Icon - Solid White, Larger, Classic Shape */}
            <Cloud className="w-16 h-16 text-white fill-white" strokeWidth={2} />
            
            {/* File Icon overlaid - Blue to contrast with white cloud */}
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 mt-1.5">
              <FileText className="w-6 h-6 text-[#084CFF] fill-blue-50" strokeWidth={2.5} />
            </div>
          </div>
          
          <h1 className="text-5xl font-extrabold text-[#084CFF] mb-2 tracking-wide">
            {APP_NAME}
          </h1>
          
          <p className="text-slate-500 text-lg max-w-sm mx-auto font-medium leading-relaxed">
            Armazene, organize e acesse tudo na sua Nuvem KIVO.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="w-full pt-2">
          <button
            onClick={() => navigate('/login')}
            className="w-full bg-[#084CFF] text-white font-bold py-4 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 flex items-center justify-center gap-2 group"
          >
            <LogIn className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
            Entrar
          </button>
        </div>

        <div className="pt-8 text-center">
          <p className="text-xs text-slate-400">© 2025 {APP_NAME}. Todos os direitos reservados.</p>
        </div>
      </div>
    </div>
  );
};

export default Home;