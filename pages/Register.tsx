import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, User, Mail, Lock } from 'lucide-react';

const APP_NAME = "KIVO";

const Register: React.FC = () => {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // ADMIN CREDENTIALS
  const ADMIN_EMAIL = "paulojbo@outlook.com";

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();

    // Normalize email: trim whitespace and lowercase
    const normalizedEmail = email.trim().toLowerCase();

    // Just simulation logic for now
    if (normalizedEmail === ADMIN_EMAIL.toLowerCase()) {
      navigate('/admin/dashboard');
    } else {
      navigate('/client/dashboard');
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-slate-50 p-6">
      <div className="max-w-md w-full mx-auto bg-white rounded-2xl shadow-xl p-8">
        <Link to="/" className="inline-flex items-center text-sm text-slate-500 hover:text-[#084CFF] mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-1" />
          Voltar
        </Link>
        
        <h2 className="text-3xl font-bold text-slate-800 mb-2">Criar conta</h2>
        <p className="text-slate-500 mb-8">Comece a usar o {APP_NAME} hoje mesmo</p>

        <form onSubmit={handleRegister} className="space-y-5">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">Nome Completo</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input
                type="text"
                required
                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all text-slate-800"
                placeholder="Seu nome"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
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

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700">Senha</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input
                type="password"
                required
                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all text-slate-800"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-[#084CFF] text-white font-bold py-3.5 rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100 mt-2"
          >
            Criar Conta
          </button>
        </form>

        <p className="mt-8 text-center text-slate-600">
          Já tem uma conta?{' '}
          <Link to="/login" className="text-[#084CFF] font-semibold hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Register;