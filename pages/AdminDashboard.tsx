import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import { 
  LogOut, 
  ShieldCheck, 
  Plus, 
  X, 
  User as UserIcon, 
  Building2, 
  Trash2, 
  Cloud, 
  FileText, 
  AlertCircle,
  Search,
  ChevronLeft,
  ChevronRight,
  Users,
  CheckCircle,
  UserX,
  HardDrive
} from 'lucide-react';

const APP_NAME = "KIVO";

// 1. Definition of User Interface with Portuguese fields
interface User {
  id: string;
  nomeEmpresa: string;
  nomeUsuario: string;
  emailLogin: string;
  senhaInicial: string;
  plano: string;
  status: 'Ativo' | 'Inativo';
  createdAt: string;
  // New fields for storage and limits
  espacoUsadoMB: number;
  capacidadeTotalMB: number;
  maxUsers: number; // Novo campo para limite de usuários
}

// Definição dos Planos e Limites Padrão
const PLAN_DEFAULTS: Record<string, { mb: number; users: number }> = {
  'Kivo Free': { mb: 50, users: 1 },
  'Kivo Bronze': { mb: 2048, users: 3 }, // 2GB
  'Kivo Prata': { mb: 5120, users: 5 },  // 5GB
  'Kivo Ouro': { mb: 20480, users: 10 }, // 20GB
  'Kivo Diamante': { mb: 0, users: 0 }   // Customizado
};

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();

  // 2. State for Users List
  const [users, setUsers] = useState<User[]>([]);
  
  // Real-time usage calculation from Supabase
  const [clientUsage, setClientUsage] = useState<Record<string, number>>({});
  
  // State for Historical Deleted Count
  const [deletedCount, setDeletedCount] = useState(0);

  // State for Create/Edit Modal visibility
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // State for tracking which user is being edited (null = creating new)
  const [editingId, setEditingId] = useState<string | null>(null);

  // State for Delete Confirmation Modal (stores the user to be deleted)
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  // State for New/Edit User Form
  const [formData, setFormData] = useState({
    nomeEmpresa: '',
    nomeUsuario: '',
    emailLogin: '',
    senhaInicial: '',
    plano: 'Kivo Free',
    status: 'Ativo' as 'Ativo' | 'Inativo',
    espacoUsadoMB: 0,
    capacidadeTotalMB: 50, // Default for Free
    maxUsers: 1,           // Default for Free
    customGB: 0            // Helper for Diamante input
  });

  // Validação de E-mail
  const [emailError, setEmailError] = useState('');

  // PAGINATION & SEARCH STATES
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [searchTerm, setSearchTerm] = useState('');

  // Helper to parse file size string to Bytes (Legacy)
  const parseSizeToBytes = (sizeStr: string): number => {
    if (!sizeStr) return 0;
    const parts = sizeStr.split(' ');
    if (parts.length < 2) {
        // Fallback: check if string is just a number
        if (!isNaN(Number(sizeStr))) return Number(sizeStr);
        return 0;
    }
    const value = parseFloat(parts[0]);
    const unit = parts[1].toUpperCase();
    
    switch (unit) {
        case 'BYTES': return value;
        case 'KB': return value * 1024;
        case 'MB': return value * 1024 * 1024;
        case 'GB': return value * 1024 * 1024 * 1024;
        case 'TB': return value * 1024 * 1024 * 1024 * 1024;
        default: return 0;
    }
  };

  // FETCH LIVE USAGE STATS FROM SUPABASE
  const fetchLiveStats = async () => {
    try {
      // Get sizes for all files in the system to aggregate per user
      const { data: allFilesData, error } = await supabase
        .from('arquivos')
        .select('user_id, size');

      if (error) throw error;

      const usageMap: Record<string, number> = {};

      allFilesData?.forEach((f: any) => {
        if (!f.user_id) return;
        
        let bytes = 0;
        if (typeof f.size === 'number') {
            bytes = f.size;
        } else if (typeof f.size === 'string') {
            bytes = parseSizeToBytes(f.size);
        }

        if (!usageMap[f.user_id]) usageMap[f.user_id] = 0;
        usageMap[f.user_id] += bytes;
      });

      setClientUsage(usageMap);

    } catch (err) {
      console.error("Error fetching global stats:", err);
    }
  };

  // Load users and stats on mount
  useEffect(() => {
    const storedUsers = localStorage.getItem('docbox_users');
    const storedStats = localStorage.getItem('docbox_admin_stats');

    if (storedUsers) {
      setUsers(JSON.parse(storedUsers));
    } else {
      // Default dummy data if empty
      const initialUsers: User[] = [
        {
          id: '1',
          nomeEmpresa: 'Empresa Demo Ltda',
          nomeUsuario: 'João Silva',
          emailLogin: 'joao@empresa.com',
          senhaInicial: '123',
          plano: 'Kivo Ouro',
          status: 'Ativo',
          createdAt: new Date().toISOString(),
          espacoUsadoMB: 0,
          capacidadeTotalMB: 20480,
          maxUsers: 10
        }
      ];
      setUsers(initialUsers);
      localStorage.setItem('docbox_users', JSON.stringify(initialUsers));
    }

    if (storedStats) {
      const stats = JSON.parse(storedStats);
      setDeletedCount(stats.deletedCount || 0);
    }

    fetchLiveStats();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('kivoSessao');
    navigate('/');
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    // Limpar erro de e-mail ao digitar
    if (name === 'emailLogin') {
      setEmailError('');
    }
    
    setFormData(prev => {
      const newData = { ...prev, [name]: value };
      
      // Auto-update capacity and users if plan changes
      if (name === 'plano') {
        if (value !== 'Kivo Diamante') {
            const defaults = PLAN_DEFAULTS[value];
            newData.capacidadeTotalMB = defaults.mb;
            newData.maxUsers = defaults.users;
            newData.customGB = 0;
        } else {
            // Se mudou para Diamante, zera ou mantém os atuais para edição manual
            newData.customGB = 0;
            newData.capacidadeTotalMB = 0;
            newData.maxUsers = 0;
        }
      }

      // Handle Custom GB Input for Diamante
      if (name === 'customGB') {
          const gb = parseFloat(value) || 0;
          newData.capacidadeTotalMB = gb * 1024; // Convert GB to MB for storage
      }

      return newData;
    });
  };

  // Helper to open modal for creation
  const handleOpenCreateModal = () => {
    setEditingId(null);
    setEmailError('');
    setFormData({
      nomeEmpresa: '',
      nomeUsuario: '',
      emailLogin: '',
      senhaInicial: '',
      plano: 'Kivo Free',
      status: 'Ativo',
      espacoUsadoMB: 0,
      capacidadeTotalMB: 50,
      maxUsers: 1,
      customGB: 0
    });
    setIsModalOpen(true);
  };

  // Helper to open modal for editing
  const handleEditUser = (user: User) => {
    setEditingId(user.id);
    setEmailError('');
    
    // Se for plano Diamante, calcular GBs para exibir no input
    const isDiamante = user.plano === 'Kivo Diamante';
    const customGB = isDiamante ? (user.capacidadeTotalMB / 1024) : 0;

    setFormData({
      nomeEmpresa: user.nomeEmpresa,
      nomeUsuario: user.nomeUsuario,
      emailLogin: user.emailLogin,
      senhaInicial: user.senhaInicial,
      plano: user.plano,
      status: user.status,
      espacoUsadoMB: user.espacoUsadoMB || 0,
      capacidadeTotalMB: user.capacidadeTotalMB,
      maxUsers: user.maxUsers || 1, // Fallback safe
      customGB: customGB
    });
    setIsModalOpen(true);
  };

  // Helper to close create/edit modal
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();

    // Basic validation
    if (!formData.nomeEmpresa || !formData.nomeUsuario || !formData.emailLogin || !formData.senhaInicial) {
      alert("Por favor, preencha todos os campos obrigatórios.");
      return;
    }

    if (formData.plano === 'Kivo Diamante') {
        if (formData.capacidadeTotalMB <= 0 || formData.maxUsers <= 0) {
            alert("Para o plano Diamante, defina o espaço e o número de usuários.");
            return;
        }
    }

    // 1. VALIDAÇÃO DE E-MAIL ÚNICO
    const normalizedEmail = formData.emailLogin.trim().toLowerCase();
    const duplicateUser = users.find(u => {
      if (editingId && u.id === editingId) return false;
      return u.emailLogin.trim().toLowerCase() === normalizedEmail;
    });

    if (duplicateUser) {
      setEmailError("Já existe um usuário cadastrado com este e-mail. Use outro e-mail.");
      return;
    }

    // 2. VALIDAÇÃO DE REDUÇÃO DE PLANO (Se já tiver usuários criados)
    if (editingId) {
        const storedInternalUsers = localStorage.getItem('docbox_internal_users');
        if (storedInternalUsers) {
            const internalList = JSON.parse(storedInternalUsers);
            const currentInternalCount = internalList.filter((u: any) => u.clientId === editingId).length;
            
            const totalUsers = 1 + currentInternalCount;
            
            if (totalUsers > formData.maxUsers) {
                alert("Este cliente possui mais usuários do que o permitido por este plano. Ajuste os usuários antes de mudar o plano.");
                return;
            }
        }
    }

    let updatedUsers: User[];

    if (editingId) {
      // EDIT MODE
      updatedUsers = users.map((user) => {
        if (user.id === editingId) {
          return {
            ...user,
            ...formData,
            espacoUsadoMB: Number(formData.espacoUsadoMB),
            capacidadeTotalMB: Number(formData.capacidadeTotalMB),
            maxUsers: Number(formData.maxUsers)
          };
        }
        return user;
      });
      alert("Usuário/cliente atualizado com sucesso!");
    } else {
      // CREATE MODE
      const newUser: User = {
        id: Date.now().toString(),
        ...formData,
        espacoUsadoMB: 0, 
        capacidadeTotalMB: Number(formData.capacidadeTotalMB),
        maxUsers: Number(formData.maxUsers),
        createdAt: new Date().toISOString(),
      };
      updatedUsers = [...users, newUser];
      alert("Usuário/cliente cadastrado com sucesso!");
    }

    setUsers(updatedUsers);
    localStorage.setItem('docbox_users', JSON.stringify(updatedUsers));
    
    // Atualizar a sessão do usuário atual se ele for o que está sendo editado (caso raro de auto-edição, mas boa prática)
    const currentUserSession = localStorage.getItem('kivo_current_user');
    if (currentUserSession && editingId) {
        const sessionUser = JSON.parse(currentUserSession);
        if (sessionUser.id === editingId) {
             const updatedUser = updatedUsers.find(u => u.id === editingId);
             if (updatedUser) {
                 localStorage.setItem('kivo_current_user', JSON.stringify(updatedUser));
             }
        }
    }

    handleCloseModal();
  };

  // --- DELETE LOGIC ---

  const handleClickDelete = (user: User) => {
    setUserToDelete(user);
  };

  const handleConfirmDelete = () => {
    if (!userToDelete) return;

    // 1. Remove the Client Record
    const updatedUsers = users.filter(u => u.id !== userToDelete.id);
    setUsers(updatedUsers);
    localStorage.setItem('docbox_users', JSON.stringify(updatedUsers));

    // 2. CASCADING DELETE
    const storedInternalUsers = localStorage.getItem('docbox_internal_users');
    if (storedInternalUsers) {
      try {
        const internalList = JSON.parse(storedInternalUsers);
        const keptInternal = internalList.filter((u: any) => u.clientId !== userToDelete.id);
        localStorage.setItem('docbox_internal_users', JSON.stringify(keptInternal));
      } catch (err) {
        console.error("Erro ao limpar usuários internos", err);
      }
    }

    // Clean up local folders reference if any (though source of truth is now DB for files)
    const storedFolders = localStorage.getItem('docbox_folders');
    if (storedFolders) {
      try {
        const folderList = JSON.parse(storedFolders);
        const keptFolders = folderList.filter((f: any) => f.userId !== userToDelete.id);
        localStorage.setItem('docbox_folders', JSON.stringify(keptFolders));
      } catch (err) {
        console.error("Erro ao limpar pastas", err);
      }
    }
    
    // 5. UPDATE DELETED STATS
    const newDeletedCount = deletedCount + 1;
    setDeletedCount(newDeletedCount);
    localStorage.setItem('docbox_admin_stats', JSON.stringify({ deletedCount: newDeletedCount }));

    setUserToDelete(null);
    alert("Usuário e dados excluídos com sucesso.");
    fetchLiveStats(); // Refresh stats
  };

  const handleCancelDelete = () => {
    setUserToDelete(null);
  };

  // Helper for progress bar color
  const getProgressBarColor = (used: number, total: number) => {
    if (total === 0) return 'bg-slate-400';
    const percentage = (used / total) * 100;
    
    if (percentage <= 50) return 'bg-emerald-500';
    if (percentage <= 80) return 'bg-slate-400'; 
    return 'bg-red-500';
  };

  // --- FILTER & PAGINATION LOGIC ---
  const filteredUsers = users.filter(user => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      user.nomeEmpresa.toLowerCase().includes(term) ||
      user.nomeUsuario.toLowerCase().includes(term)
    );
  });

  const indexOfLastUser = currentPage * itemsPerPage;
  const indexOfFirstUser = indexOfLastUser - itemsPerPage;
  const currentUsers = filteredUsers.slice(indexOfFirstUser, indexOfLastUser);
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);

  const handlePageChange = (pageNumber: number) => {
    setCurrentPage(pageNumber);
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1); 
  };

  // --- GLOBAL STATS CALCULATIONS ---
  const countCurrentUsers = users.length;
  const countActiveUsers = users.filter(u => u.status === 'Ativo').length;
  const countInactiveUsers = users.filter(u => u.status === 'Inativo').length;

  let totalSpaceUsed = 0;
  let totalSpaceLimit = 0;

  // Iterate over users to sum up total limits and usage
  users.forEach(u => {
    const bytesUsed = clientUsage[u.id] || 0;
    totalSpaceUsed += (bytesUsed / (1024 * 1024)); // Bytes to MB
    totalSpaceLimit += (u.capacidadeTotalMB || 0); 
  });

  const displayTotalUsed = totalSpaceUsed.toFixed(1);
  const displayTotalLimit = totalSpaceLimit.toFixed(0);
  const totalSpacePercent = totalSpaceLimit > 0 
    ? Math.min((totalSpaceUsed / totalSpaceLimit) * 100, 100) 
    : 0;

  return (
    <div className="min-h-screen bg-slate-50 relative font-sans">
      {/* Navbar */}
      <nav className="bg-white shadow-sm border-b border-slate-200 px-4 md:px-8 py-5 flex items-center justify-between sticky top-0 z-10 relative">
        <div className="flex items-center gap-3 text-[#084CFF] font-bold text-xl md:text-2xl z-20">
          <div className="relative flex items-center justify-center w-10 h-10">
            <Cloud className="w-10 h-10" />
            <FileText className="w-4 h-4 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 fill-white text-[#084CFF]" />
          </div>
          <span className="hidden sm:inline">Painel Administrativo – {APP_NAME}</span>
          <span className="sm:hidden">{APP_NAME} Admin</span>
        </div>

        <div className="hidden xl:block absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 text-sm text-slate-500 italic font-medium text-center px-4 w-auto z-10">
          "Consagre ao Senhor tudo o que você faz, e os seus planos serão bem-sucedidos. Provérbios 16:3"
        </div>

        <button 
          onClick={handleLogout}
          className="flex items-center gap-2 text-slate-500 hover:text-red-600 transition-colors text-base font-medium z-20"
        >
          <LogOut className="w-5 h-5" />
          Sair
        </button>
      </nav>

      <main className="p-4 md:p-8 max-w-[1400px] mx-auto">
        
        <div className="mb-8 bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-800">Visão Geral</h1>
            <p className="text-slate-500 text-base md:text-lg mt-1">Gerencie clientes, planos e permissões do sistema.</p>
          </div>
          <div className="flex items-center gap-2 bg-blue-50 text-[#084CFF] px-5 py-3 rounded-xl font-medium text-base border border-blue-100 w-fit">
            <ShieldCheck className="w-5 h-5 flex-shrink-0" />
            <span className="truncate">Admin Logado</span>
          </div>
        </div>

        {/* --- STATS SUMMARY CARDS --- */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-500 uppercase tracking-wide">Usuários Atuais</span>
                    <div className="p-2 bg-blue-50 rounded-lg text-[#084CFF]">
                        <Users className="w-5 h-5" />
                    </div>
                </div>
                <span className="text-3xl font-extrabold text-slate-800">{countCurrentUsers}</span>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-500 uppercase tracking-wide">Ativos</span>
                    <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
                        <CheckCircle className="w-5 h-5" />
                    </div>
                </div>
                <span className="text-3xl font-extrabold text-slate-800">{countActiveUsers}</span>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-500 uppercase tracking-wide">Inativos</span>
                    <div className="p-2 bg-slate-100 rounded-lg text-slate-500">
                        <AlertCircle className="w-5 h-5" />
                    </div>
                </div>
                <span className="text-3xl font-extrabold text-slate-800">{countInactiveUsers}</span>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-500 uppercase tracking-wide">Excluídos</span>
                    <div className="p-2 bg-red-50 rounded-lg text-red-500">
                        <UserX className="w-5 h-5" />
                    </div>
                </div>
                <span className="text-3xl font-extrabold text-slate-800">{deletedCount}</span>
            </div>

            <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between">
                <div>
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-bold text-slate-500 uppercase tracking-wide">Uso total do espaço</span>
                        <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                            <HardDrive className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-extrabold text-slate-800">{displayTotalUsed} MB</span>
                        <span className="text-xs font-medium text-slate-400">de {displayTotalLimit} MB</span>
                    </div>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-1.5 mt-3 overflow-hidden">
                    <div 
                        className="h-full bg-[#084CFF] rounded-full transition-all duration-500"
                        style={{ width: `${totalSpacePercent}%` }}
                    ></div>
                </div>
            </div>

        </div>

        {/* 2. User Management Section */}
        <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden min-h-[500px]">
          <div className="p-6 md:p-8 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="text-xl md:text-2xl font-bold text-slate-800 flex items-center gap-3 mb-1">
                <UserIcon className="w-6 h-6 md:w-7 md:h-7 text-slate-400" />
                Cadastro de Usuários
              </h2>
              <p className="text-sm md:text-base text-slate-500">Gerencie os acessos das empresas parceiras</p>
            </div>
            
            <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto">
              <div className="relative w-full md:w-72">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                 <input 
                    type="text" 
                    placeholder="Pesquisar cliente…" 
                    className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none text-slate-700 transition-all shadow-sm"
                    value={searchTerm}
                    onChange={handleSearchChange}
                 />
              </div>

              <button 
                onClick={handleOpenCreateModal}
                className="bg-[#084CFF] hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-semibold text-base transition-colors flex items-center justify-center gap-2 shadow-md hover:shadow-lg w-full md:w-auto"
              >
                <Plus className="w-5 h-5" />
                Novo usuário
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-slate-600 min-w-[900px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-5 font-semibold text-slate-700 text-base">Empresa</th>
                  <th className="px-6 py-5 font-semibold text-slate-700 text-base">Usuário</th>
                  <th className="px-6 py-5 font-semibold text-slate-700 text-base">E-mail</th>
                  <th className="px-6 py-5 font-semibold text-slate-700 text-base">Cadastro</th>
                  <th className="px-6 py-5 font-semibold text-slate-700 text-base min-w-[200px]">Espaço</th>
                  <th className="px-6 py-5 font-semibold text-slate-700 text-base">Plano (Max Usuários)</th>
                  <th className="px-6 py-5 font-semibold text-slate-700 text-base">Status</th>
                  <th className="px-6 py-5 font-semibold text-slate-700 text-right text-base">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-base">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-8 py-16 text-center text-slate-400 text-lg">
                      {searchTerm 
                        ? 'Nenhum cliente encontrado com esse nome ou empresa.'
                        : 'Nenhum usuário cadastrado. Clique em "Novo usuário" para começar.'
                      }
                    </td>
                  </tr>
                ) : (
                  currentUsers.map((user) => {
                    const bytesUsed = clientUsage[user.id] || 0;
                    const used = parseFloat((bytesUsed / (1024 * 1024)).toFixed(1)); // MB
                    const total = user.capacidadeTotalMB || 50;
                    
                    const percentage = Math.min(Math.max((used / total) * 100, 0), 100);

                    return (
                      <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-5 font-medium text-slate-800">
                          <div className="flex items-center gap-3">
                            <Building2 className="w-5 h-5 text-slate-400" />
                            {user.nomeEmpresa}
                          </div>
                        </td>
                        <td className="px-6 py-5">{user.nomeUsuario}</td>
                        <td className="px-6 py-5 text-sm">{user.emailLogin}</td>
                        
                        <td className="px-6 py-5 text-sm">
                          {user.createdAt ? new Date(user.createdAt).toLocaleDateString('pt-BR') : '–'}
                        </td>

                        <td className="px-6 py-5">
                          <div className="w-full">
                            <div className="flex justify-between text-xs font-medium text-slate-500 mb-1.5">
                              <span>{used} MB</span>
                              <span>de {total} MB utilizados</span>
                            </div>
                            <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                              <div 
                                className={`h-2.5 rounded-full transition-all duration-500 ${getProgressBarColor(used, total)}`}
                                style={{ width: `${percentage}%` }}
                              ></div>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-5">
                          <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-slate-100 text-slate-800 border border-slate-200 w-fit">
                                {user.plano}
                            </span>
                            <span className="text-xs text-slate-500 font-bold ml-1">
                                {user.maxUsers} usuários max
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium border ${
                            user.status === 'Ativo' 
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                              : 'bg-red-50 text-red-700 border-red-100'
                          }`}>
                            <span className={`w-2 h-2 rounded-full ${user.status === 'Ativo' ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                            {user.status}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-right flex items-center justify-end gap-3">
                          <button 
                            onClick={() => handleEditUser(user)}
                            className="text-[#084CFF] hover:text-blue-700 font-medium text-sm transition-colors"
                          >
                            Editar
                          </button>
                          <button 
                            onClick={() => handleClickDelete(user)}
                            className="text-slate-400 hover:text-red-600 transition-colors p-1 rounded-md hover:bg-red-50"
                            title="Excluir usuário"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-center gap-2">
                <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-transparent text-slate-500 transition-colors"
                >
                    <ChevronLeft className="w-5 h-5" />
                </button>
                
                <div className="flex items-center gap-1 mx-2">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                        <button
                            key={page}
                            onClick={() => handlePageChange(page)}
                            className={`w-8 h-8 rounded-lg text-sm font-bold transition-colors ${
                                currentPage === page 
                                    ? 'bg-[#084CFF] text-white shadow-sm' 
                                    : 'text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            {page}
                        </button>
                    ))}
                </div>

                <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-transparent text-slate-500 transition-colors"
                >
                    <ChevronRight className="w-5 h-5" />
                </button>
            </div>
          )}
        </div>
      </main>

      {/* 3. Create/Edit Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">
                {editingId ? 'Editar usuário/cliente' : 'Novo usuário/cliente'}
              </h3>
              <button 
                onClick={handleCloseModal}
                className="text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-full p-1 transition-all"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleSaveUser} className="p-6 space-y-5 overflow-y-auto">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Nome da Empresa</label>
                <div className="relative">
                   <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                   <input
                    type="text"
                    name="nomeEmpresa"
                    required
                    placeholder="Ex: Acme Corp"
                    className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all"
                    value={formData.nomeEmpresa}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Nome do Usuário</label>
                  <input
                    type="text"
                    name="nomeUsuario"
                    required
                    placeholder="Ex: João Silva"
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all"
                    value={formData.nomeUsuario}
                    onChange={handleInputChange}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">E-mail de Login</label>
                  <input
                    type="email"
                    name="emailLogin"
                    required
                    placeholder="cliente@email.com"
                    className={`w-full px-4 py-3 border rounded-xl focus:ring-2 outline-none transition-all ${
                        emailError 
                        ? 'border-red-300 focus:ring-red-200 focus:border-red-400' 
                        : 'border-slate-300 focus:ring-[#084CFF] focus:border-[#084CFF]'
                    }`}
                    value={formData.emailLogin}
                    onChange={handleInputChange}
                  />
                  {emailError && (
                    <div className="flex items-center gap-1.5 mt-2 text-red-600 text-sm font-medium animate-in fade-in slide-in-from-top-1">
                        <AlertCircle className="w-4 h-4" />
                        <span>{emailError}</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Senha Inicial</label>
                <input
                  type="text"
                  name="senhaInicial"
                  required
                  placeholder="Defina uma senha provisória"
                  className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all"
                  value={formData.senhaInicial}
                  onChange={handleInputChange}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Plano</label>
                  <select
                    name="plano"
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all bg-white"
                    value={formData.plano}
                    onChange={handleInputChange}
                  >
                    <option value="Kivo Free">Kivo Free (50MB / 1 usuário)</option>
                    <option value="Kivo Bronze">Kivo Bronze (2GB / 3 usuários)</option>
                    <option value="Kivo Prata">Kivo Prata (5GB / 5 usuários)</option>
                    <option value="Kivo Ouro">Kivo Ouro (20GB / 10 usuários)</option>
                    <option value="Kivo Diamante">Kivo Diamante (Personalizado)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Status</label>
                  <select
                    name="status"
                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#084CFF] focus:border-[#084CFF] outline-none transition-all bg-white"
                    value={formData.status}
                    onChange={handleInputChange}
                  >
                    <option value="Ativo">Ativo</option>
                    <option value="Inativo">Inativo</option>
                  </select>
                </div>
              </div>

              {/* CAMPOS PERSONALIZADOS DIAMANTE */}
              {formData.plano === 'Kivo Diamante' && (
                  <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100 animate-in fade-in slide-in-from-top-2">
                      <h4 className="text-indigo-800 font-bold text-sm mb-3">Definições Personalizadas (Diamante)</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                            <label className="block text-sm font-medium text-indigo-700 mb-1.5">Espaço (GB)</label>
                            <input
                                type="number"
                                name="customGB"
                                required
                                min="1"
                                placeholder="Ex: 50"
                                className="w-full px-4 py-2 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={formData.customGB}
                                onChange={handleInputChange}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-indigo-700 mb-1.5">Máximo de Usuários</label>
                            <input
                                type="number"
                                name="maxUsers"
                                required
                                min="1"
                                placeholder="Ex: 20"
                                className="w-full px-4 py-2 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={formData.maxUsers}
                                onChange={handleInputChange}
                            />
                        </div>
                      </div>
                  </div>
              )}
              
              <div className="pt-6 flex gap-4 border-t border-slate-100 mt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 px-4 py-3 border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 font-medium transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-3 bg-[#084CFF] text-white rounded-xl hover:bg-blue-700 font-bold transition-colors shadow-lg shadow-blue-100"
                >
                  {editingId ? 'Salvar alterações' : 'Salvar usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Delete Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-8 text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8 text-red-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-2">Confirmar Exclusão</h3>
              
              <p className="text-slate-600 mb-8">
                Tem certeza que deseja excluir o usuário <br/>
                <span className="font-bold text-slate-900 text-lg">"{userToDelete.nomeUsuario}"</span>?
              </p>
              
              <div className="flex gap-4">
                <button
                  onClick={handleCancelDelete}
                  className="flex-1 px-4 py-3 bg-white border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50 font-bold transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirmDelete}
                  className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl hover:bg-red-700 font-bold transition-colors shadow-lg shadow-red-100"
                >
                  Excluir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;