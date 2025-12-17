import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, AlertCircle, Eye, EyeOff, Cloud, FileText, CheckCircle, ArrowRight } from 'lucide-react';

const APP_NAME = "KIVO";

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);
  const [error, setError] = useState('');
  
  // State for password visibility
  const [showPassword, setShowPassword] = useState(false);

  // ADMIN CREDENTIALS
  const ADMIN_EMAIL = "paulojbo@outlook.com";
  const ADMIN_PASSWORD = "290824";

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    // Normalize email: trim whitespace and lowercase
    const normalizedEmail = email.trim().toLowerCase();
    
    // 1. Check Admin
    if (normalizedEmail === ADMIN_EMAIL.toLowerCase()) {
      // Validate Admin Password
      if (password === ADMIN_PASSWORD) {
        if (keepLoggedIn) {
          localStorage.setItem('kivoSessao', JSON.stringify({ type: 'admin', userId: 'admin' }));
        }
        navigate('/admin/dashboard');
        return;
      } else {
        // Correct email but wrong password -> Show error and stop
        setError("Usuário com e-mail inválido ou acesso bloqueado. Fale com o administrador.");
        return;
      }
    } 

    // Load Owner Users
    const storedUsers = localStorage.getItem('docbox_users');
    let users = [];
    if (storedUsers) {
      try {
        users = JSON.parse(storedUsers);
      } catch (err) {
        console.error("Error parsing users from local storage", err);
      }
    }

    // 2. Check Client User (Account Owner)
    const foundOwner = users.find((u: any) => 
      u.emailLogin && 
      u.emailLogin.trim().toLowerCase() === normalizedEmail &&
      u.senhaInicial === password
    );

    if (foundOwner) {
      if (foundOwner.status === 'Ativo') {
        // Save current user session (Owner)
        localStorage.setItem('kivo_current_user', JSON.stringify(foundOwner));
        
        if (keepLoggedIn) {
          localStorage.setItem('kivoSessao', JSON.stringify({ type: 'client', userId: foundOwner.id }));
        }

        navigate('/client/dashboard');
        return;
      } else {
        setError("Usuário ou senha inválidos, ou acesso bloqueado. Fale com o administrador.");
        return;
      }
    }

    // 3. Check Internal Users (Sub-users)
    const storedInternalUsers = localStorage.getItem('docbox_internal_users');
    let internalUsers = [];
    if (storedInternalUsers) {
      try {
        internalUsers = JSON.parse(storedInternalUsers);
      } catch (err) {
        console.error("Error parsing internal users", err);
      }
    }

    const foundInternal = internalUsers.find((u: any) => 
      u.email.trim().toLowerCase() === normalizedEmail &&
      u.password === password &&
      u.active === true
    );

    if (foundInternal) {
      // Find the Owner account associated with this internal user to get Company Name, Plan, etc.
      const ownerAccount = users.find((u: any) => u.id === foundInternal.clientId);

      if (ownerAccount) {
         if (ownerAccount.status !== 'Ativo') {
            setError("A conta da empresa está inativa. Fale com o administrador.");
            return;
         }

         // Create a Hybrid Session Object
         const sessionUser = {
           ...ownerAccount,
           nomeUsuario: foundInternal.name, // Use internal user's name
           // Add Internal Flags
           isInternal: true,
           internalId: foundInternal.id,
           allowedFolderIds: foundInternal.allowedFolderIds
         };

         localStorage.setItem('kivo_current_user', JSON.stringify(sessionUser));

         if (keepLoggedIn) {
           localStorage.setItem('kivoSessao', JSON.stringify({ type: 'client', userId: ownerAccount.id }));
         }

         navigate('/client/dashboard');
         return;
      }
    }

    // If neither Owner nor Internal User found (or inactive)
    setError("Usuário com e-mail inválido ou acesso bloqueado. Fale com o administrador.");
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">
      
      {/* 
         LEFT COLUMN (Blue Info Block) 
      */}
      <div className="w-full lg:w-1/2 bg-[#084CFF] text-white flex flex-col justify-center p-8 md:p-12 lg:p-16 xl:p-24 relative overflow-hidden min-h-[400px] lg:min-h-screen">
         {/* Content */}
         <div className="max-w-md w-full mx-auto relative z-10">
            
            {/* White Logo */}
            <div className="flex flex-col items-center lg:items-start mb-12">
               <div className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 text-white mb-4 shadow-xl">
                  <Cloud className="w-12 h-12 text-white fill-white" strokeWidth={2} />
                  <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 mt-1">
                    <FileText className="w-5 h-5 text-[#084CFF] fill-blue-50" strokeWidth={2.5} />
                  </div>
               </div>
               <h1 className="text-3xl font-extrabold text-white tracking-wide">{APP_NAME}</h1>
            </div>

            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-6 tracking-tight">
              Ainda não usa o {APP_NAME}?
            </h2>
            <p className="text-blue-100 text-lg md:text-xl mb-10 leading-relaxed font-medium">
              Organize os documentos da sua empresa em um só lugar, com segurança e controle de acesso.
            </p>

            <ul className="space-y-5 mb-12">
               <li className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
                     <CheckCircle className="w-5 h-5 text-white" />
                  </div>
                  <span className="font-semibold text-lg">Acesso por usuário</span>
               </li>
               <li className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
                     <CheckCircle className="w-5 h-5 text-white" />
                  </div>
                  <span className="font-semibold text-lg">Permissões por pasta</span>
               </li>
               <li className="flex items-center gap-4">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
                     <CheckCircle className="w-5 h-5 text-white" />
                  </div>
                  <span className="font-semibold text-lg">Nuvem segura para empresas</span>
               </li>
            </ul>

            <a 
              href="https://wa.me/558198591594" 
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-white text-[#084CFF] px-8 py-4 rounded-xl font-bold text-lg hover:bg-blue-50 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 w-full sm:w-auto"
            >
               Quero conhecer o KIVO
               <ArrowRight className="w-5 h-5" />
            </a>
         </div>

         {/* Social Icons Footer */}
         <div className="absolute bottom-8 left-0 w-full px-8 md:px-12 lg:px-16 xl:px-24 flex justify-center lg:justify-start gap-6 z-20">
            {/* WhatsApp */}
            <a 
              href="https://wa.me/558198591594" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-white/70 hover:text-white hover:scale-110 transition-all duration-300"
              title="Fale conosco no WhatsApp"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
              </svg>
            </a>
            {/* Instagram */}
            <a 
              href="https://www.instagram.com/kivocloud?igsh=aDZvejVwYThjNmMz" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-white/70 hover:text-white hover:scale-110 transition-all duration-300"
              title="Siga-nos no Instagram"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
              </svg>
            </a>
         </div>

         {/* Decorative Background Blobs */}
         <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-30 -translate-y-1/2 translate-x-1/3 animate-pulse"></div>
         <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-600 rounded-full mix-blend-multiply filter blur-3xl opacity-30 translate-y-1/2 -translate-x-1/3"></div>
      </div>

      {/* 
         RIGHT COLUMN (Login Form) 
      */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center p-8 md:p-12 lg:p-16 xl:p-24 bg-white relative">
        <div className="max-w-md w-full mx-auto">
          
          {/* Logo Section (Blue on White) */}
          <div className="flex flex-col items-center mb-6">
             <div className="relative flex items-center justify-center w-16 h-16 rounded-xl bg-[#084CFF] text-white shadow-lg shadow-blue-200 mb-4">
                <Cloud className="w-10 h-10 text-white fill-white" strokeWidth={2} />
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 mt-1">
                  <FileText className="w-4 h-4 text-[#084CFF] fill-blue-50" strokeWidth={2.5} />
                </div>
             </div>
             <h1 className="text-2xl font-extrabold text-[#084CFF] tracking-wide">{APP_NAME}</h1>
          </div>

          <div className="flex flex-col items-center text-center mb-8">
             <h2 className="text-3xl font-bold text-slate-800 mb-2">Acesse sua conta</h2>
             <p className="text-slate-500">Informe suas credenciais para continuar.</p>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 text-red-600 p-4 rounded-xl text-sm flex items-start gap-3 border border-red-100 animate-in fade-in slide-in-from-top-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">E-mail</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input
                  type="email"
                  required
                  className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all text-slate-800"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-semibold text-slate-700">Senha</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  className="w-full pl-12 pr-12 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all text-slate-800"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none p-1"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" />
                  ) : (
                    <Eye className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center pt-2">
              <input
                id="keep-logged-in"
                type="checkbox"
                checked={keepLoggedIn}
                onChange={(e) => setKeepLoggedIn(e.target.checked)}
                className="w-4 h-4 text-[#084CFF] border-slate-300 rounded focus:ring-[#084CFF] cursor-pointer"
              />
              <label htmlFor="keep-logged-in" className="ml-2 text-sm text-slate-600 cursor-pointer select-none font-medium">
                Manter conectado
              </label>
            </div>

            <button
              type="submit"
              className="w-full bg-[#084CFF] text-white font-bold py-4 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 hover:shadow-xl hover:-translate-y-0.5 mt-2"
            >
              Entrar
            </button>
          </form>
        </div>
      </div>

    </div>
  );
};

export default Login;