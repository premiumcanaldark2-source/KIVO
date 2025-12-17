import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import JSZip from 'jszip'; 
import { supabase } from '../supabase'; // Import Supabase client
import { 
  LogOut, 
  Cloud, 
  FileText, 
  Folder as FolderIcon, 
  Search, 
  ChevronRight, 
  Home, 
  Trash2, 
  Pencil, 
  Plus, 
  Upload, 
  HardDrive, 
  X, 
  AlertTriangle, 
  ChevronLeft, 
  Users, 
  KeyRound, 
  Calendar, 
  PieChart, 
  BarChart3, 
  CheckCircle, 
  Archive,
  Eye,
  EyeOff,
  UserPlus
} from 'lucide-react';

// Declaração global para o Chart.js
declare const Chart: any;

// Types
interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  userId: string;
  createdAt: string;
}

interface FileDoc {
  id: string;
  name: string;
  folderId: string | null;
  userId?: string; 
  size: string; 
  type: string;
  createdAt: string;
  url?: string; 
}

interface User {
  id: string;
  nomeUsuario: string;
  nomeEmpresa: string;
  emailLogin: string;
  espacoUsadoMB?: number;
  capacidadeTotalMB?: number;
  plano?: string; 
  isInternal?: boolean;
  internalId?: string; 
  allowedFolderIds?: string[];
  canRename?: boolean; 
  canDelete?: boolean; 
  maxUsers?: number; 
}

interface InternalUser {
  id: string;
  clientId: string; 
  name: string;
  email: string;
  password: string;
  status: 'Ativo' | 'Inativo';
  active?: boolean; 
  allowedFolderIds: string[];
  canRename?: boolean; 
  canDelete?: boolean; 
  createdAt: string;
}

// Updated Pending File Interface
interface PendingFile {
  uid: string;
  file: File;
  originalName: string;
  displayName: string;
  date: string; // Fixed to Today
  size: string;
  status: 'pending' | 'uploading' | 'success' | 'error';
  errorMessage?: string;
}

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error';
}

interface DashboardStats {
  totalBytes: number;
  fileCount: number;
  folderCount: number;
  lastUpload: string | null;
  monthlyUploads: { month: string; count: number; total_size: number }[];
}

const APP_NAME = "KIVO";

const ClientDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  
  const [currentView, setCurrentView] = useState<'documents' | 'users'>('documents');
  
  const [folders, setFolders] = useState<Folder[]>([]);
  const [files, setFiles] = useState<FileDoc[]>([]); // FILES IN CURRENT VIEW
  const [internalUsers, setInternalUsers] = useState<InternalUser[]>([]); 
  
  // GLOBAL STATS (Source of Truth for Sidebar/Charts)
  const [dashboardStats, setDashboardStats] = useState<DashboardStats>({
    totalBytes: 0,
    fileCount: 0,
    folderCount: 0,
    lastUpload: null,
    monthlyUploads: []
  });

  const [currentFolder, setCurrentFolder] = useState<Folder | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  
  const [isZipping, setIsZipping] = useState(false);
  const [isSavingUpload, setIsSavingUpload] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  const pieChartRef = useRef<HTMLCanvasElement | null>(null);
  const barChartRef = useRef<HTMLCanvasElement | null>(null);
  const pieChartInstance = useRef<any>(null);
  const barChartInstance = useRef<any>(null);

  // MODAL STATES
  const [isCreateFolderModalOpen, setIsCreateFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [createError, setCreateError] = useState('');

  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [folderToRename, setFolderToRename] = useState<Folder | null>(null);
  const [renameFolderName, setRenameFolderName] = useState('');
  const [renameError, setRenameError] = useState('');

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  const [isRenameFileModalOpen, setIsRenameFileModalOpen] = useState(false);
  const [fileToRename, setFileToRename] = useState<FileDoc | null>(null);
  const [renameFileName, setRenameFileName] = useState('');
  const [renameFileError, setRenameFileError] = useState('');

  const [isDeleteFileModalOpen, setIsDeleteFileModalOpen] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<FileDoc | null>(null);

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingInternalUser, setEditingInternalUser] = useState<InternalUser | null>(null);
  const [userFormData, setUserFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    status: 'Ativo' as 'Ativo' | 'Inativo',
    allowedFolderIds: [] as string[],
    canRename: null as boolean | null,
    canDelete: null as boolean | null
  });
  
  const [fieldErrors, setFieldErrors] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    folders: '',
    rename: '',
    delete: ''
  });
  const [userCreationError, setUserCreationError] = useState('');

  const [isDeleteUserModalOpen, setIsDeleteUserModalOpen] = useState(false);
  const [internalUserToDelete, setInternalUserToDelete] = useState<InternalUser | null>(null);

  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current: '',
    new: '',
    confirm: ''
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  const [passwordErrors, setPasswordErrors] = useState({
    current: '',
    new: '',
    confirm: ''
  });

  // Helper to extract readable error messages
  const getErrorMessage = (error: any): string => {
    if (!error) return "Erro desconhecido";
    if (typeof error === 'string') return error;
    if (error instanceof Error) return error.message;
    // Supabase specific error structure
    if (error?.message) return error.message;
    if (error?.error_description) return error.error_description;
    return JSON.stringify(error);
  };

  // Helper to parse file size string to Bytes (Robust)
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

  // --- INITIALIZATION ---
  useEffect(() => {
    const currentUserStr = localStorage.getItem('kivo_current_user');
    
    if (!currentUserStr) {
      navigate('/login');
      return;
    }
    
    let currentUser: User;
    try {
      currentUser = JSON.parse(currentUserStr);
    } catch (e) {
      console.error("Error parsing user", e);
      navigate('/login');
      return;
    }
    
    // Internal Users still on LocalStorage for now
    const storedInternalUsersStr = localStorage.getItem('docbox_internal_users');
    let loadedInternalUsers: InternalUser[] = [];
    if (storedInternalUsersStr) {
      loadedInternalUsers = JSON.parse(storedInternalUsersStr);
      setInternalUsers(loadedInternalUsers);
    }

    if (currentUser.isInternal && currentUser.internalId) {
       const freshUserData = loadedInternalUsers.find(u => u.id === currentUser.internalId);
       if (freshUserData) {
         currentUser = {
           ...currentUser,
           allowedFolderIds: freshUserData.allowedFolderIds,
           canRename: freshUserData.canRename,
           canDelete: freshUserData.canDelete
         };
       }
    } else {
       // Refresh generic plan data
       const storedUsers = localStorage.getItem('docbox_users');
       if (storedUsers) {
          const usersList = JSON.parse(storedUsers);
          const freshMaster = usersList.find((u: any) => u.id === currentUser.id);
          if (freshMaster) {
             currentUser = { 
               ...currentUser, 
               plano: freshMaster.plano, 
               capacidadeTotalMB: freshMaster.capacidadeTotalMB,
               maxUsers: freshMaster.maxUsers || 1
             };
          }
       }
    }

    setUser(currentUser);
    
  }, [navigate]);

  // --- FETCH DATA FROM SUPABASE ---
  const fetchFolders = async () => {
    if (!user) return;
    try {
        let query = supabase.from('pastas').select('*');
        const { data, error } = await query.eq('user_id', user.id);

        if (error) throw error;
        
        if (data) {
            const mappedFolders: Folder[] = data.map((r: any) => ({
                id: r.id,
                name: r.name,
                parentId: r.parent_id,
                userId: r.user_id,
                createdAt: r.created_at
            }));
            setFolders(mappedFolders);
        }
    } catch (err: any) {
        console.error("Erro ao buscar pastas:", getErrorMessage(err));
        // Silently fail for folders to avoid spamming user
    }
  };

  const fetchFiles = async () => {
    if (!user) return;
    setIsLoadingFiles(true);

    try {
      // Base query: always filter by user
      let query = supabase
        .from('arquivos')
        .select('*')
        .eq('user_id', user.id);

      // BUSCA GLOBAL VS NAVEGAÇÃO POR PASTA
      if (searchQuery && searchQuery.trim().length > 0) {
        // Se houver busca, filtra pelo nome (ilike) e IGNORA a pasta atual
        query = query.ilike('nome_exibicao', `%${searchQuery}%`);
      } else {
        // Se NÃO houver busca, respeita a navegação de pastas
        if (currentFolder) {
          query = query.eq('id_da_pasta', currentFolder.id);
        } else {
          query = query.is('id_da_pasta', null);
        }
      }
      
      const { data, error } = await query;

      if (error) throw error;

      if (data) {
        const mappedFiles: FileDoc[] = data.map((row: any) => ({
          id: row.id,
          name: row.nome_exibicao || 'Sem nome',
          folderId: row.id_da_pasta,
          userId: user.id, 
          size: formatBytes(row.size || 0), 
          type: row.mime_type || 'application/octet-stream',
          createdAt: row.criado_em || new Date().toISOString(),
          url: row.storage_path
        }));
        
        mappedFiles.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setFiles(mappedFiles);
      }
    } catch (err: any) {
      console.error("Error fetching files:", getErrorMessage(err));
      addToast(`Erro ao carregar arquivos: ${getErrorMessage(err)}`, "error");
    } finally {
      setIsLoadingFiles(false);
    }
  };

  // --- NEW: FETCH GLOBAL STATS (Reliable Client-Side Query) ---
  const fetchDashboardStats = async () => {
    if (!user) return;

    try {
      // We rely solely on direct DB queries to ensure we get the real state of the database.
      // Selecting '*' ensures we don't fail if a specific column (like criado_em) is missing from the schema.
      
      // 1. Fetch ALL files for the user to aggregate stats
      const { data: filesData, error: filesError } = await supabase
        .from('arquivos')
        .select('*') // Changed to * to prevent "Column not found" errors
        .eq('user_id', user.id);

      // 2. Fetch folder count
      const { count: folderCount, error: folderError } = await supabase
        .from('pastas')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id);

      if (filesError) throw filesError;

      let totalBytes = 0;
      let lastUploadDate: Date | null = null;
      const monthlyAgg: Record<string, { count: number, total_size: number }> = {};

      filesData?.forEach((f: any) => {
        // Robust Size Parsing
        let sizeBytes = 0;
        if (typeof f.size === 'number') {
            sizeBytes = f.size;
        } else if (typeof f.size === 'string') {
            sizeBytes = parseSizeToBytes(f.size);
        }
        
        totalBytes += sizeBytes;

        // Date & Monthly Stats
        // Check varying date column names that might exist
        const dateStr = f.criado_em || f.created_at || f.documento_data;
        
        if (dateStr) {
            const d = new Date(dateStr);
            if (!isNaN(d.getTime())) {
                if (!lastUploadDate || d > lastUploadDate) {
                    lastUploadDate = d;
                }

                // Bucket by Month (YYYY-MM)
                const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                
                // Aggregate
                if (!monthlyAgg[key]) monthlyAgg[key] = { count: 0, total_size: 0 };
                monthlyAgg[key].count++;
                monthlyAgg[key].total_size += sizeBytes;
            }
        }
      });

      // Prepare Monthly Uploads Array (Last 12 months usually relevant, but we show all for now)
      const monthlyUploads = Object.entries(monthlyAgg)
        .map(([month, stats]) => ({ month, ...stats }))
        .sort((a, b) => a.month.localeCompare(b.month)); // Sort chronological

      setDashboardStats({
        totalBytes,
        fileCount: filesData?.length || 0,
        folderCount: folderCount || 0,
        lastUpload: lastUploadDate ? lastUploadDate.toISOString() : null,
        monthlyUploads
      });

    } catch (err: any) {
      console.error("Error calculating dashboard stats:", getErrorMessage(err));
    }
  };

  useEffect(() => {
    if (user) {
      // Debounce search to avoid too many DB calls
      const timer = setTimeout(() => {
          fetchFolders();
          fetchFiles(); // View files for current view (now handles search)
          fetchDashboardStats(); // Global stats for charts/bars
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [user, currentFolder, searchQuery]); // Added searchQuery as dependency


  useEffect(() => {
    setCurrentPage(1);
  }, [currentFolder, searchQuery, currentView]);

  const addToast = (message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
        removeToast(id);
    }, 4000);
  };

  const removeToast = (id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const formatBytes = (bytes: number, decimals = 2) => {
    if (!+bytes) return '0 Bytes';
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
  };

  const formatStorageDisplay = (mb: number) => {
    if (mb >= 1024) {
      return `${(mb / 1024).toFixed(1).replace('.0', '').replace('.',',')} GB`;
    }
    return `${mb.toFixed(0)} MB`;
  };

  // USE GLOBAL STATS for Storage Bar and Charts
  const usedSpace = parseFloat((dashboardStats.totalBytes / (1024 * 1024)).toFixed(1));
  const totalSpace = user?.capacidadeTotalMB || 50;
  const usagePercent = totalSpace > 0 ? Math.min((usedSpace / totalSpace) * 100, 100) : 100;
  const planName = user?.plano || 'Kivo Free';
  const progressBarColor = 'bg-[#084CFF]'; 

  // Filter folders: 
  const currentViewFolders = folders.filter(f => {
    if (user?.isInternal) {
        if (!user.allowedFolderIds?.includes(f.id)) return false;
    }
    if (searchQuery) {
        return f.name.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return currentFolder ? f.parentId === currentFolder.id : f.parentId === null;
  });

  // Files are already filtered by the DB query in fetchFiles, but we keep basic frontend filters just in case
  const currentViewFiles = files.filter(f => {
    if (user?.isInternal) {
        if (!f.folderId || !user.allowedFolderIds?.includes(f.folderId)) return false;
    }
    // If we have search results from DB, they will be in 'files'.
    // We just ensure we display them.
    if (searchQuery) {
        return true; 
    }
    // Standard view logic
    return currentFolder ? f.folderId === currentFolder.id : f.folderId === null;
  });

  const totalPages = Math.ceil(currentViewFiles.length / itemsPerPage);
  const indexOfLastFile = currentPage * itemsPerPage;
  const indexOfFirstFile = indexOfLastFile - itemsPerPage;
  const paginatedFiles = currentViewFiles.slice(indexOfFirstFile, indexOfLastFile);

  const myInternalUsers = internalUsers.filter(u => user && u.clientId === user.id);
  const totalUserPages = Math.ceil(myInternalUsers.length / itemsPerPage);
  const indexOfLastUser = currentPage * itemsPerPage;
  const indexOfFirstUser = indexOfLastUser - itemsPerPage;
  const paginatedUsers = myInternalUsers.slice(indexOfFirstUser, indexOfLastUser);

  const canRename = user?.isInternal ? !!user.canRename : true;
  const canDelete = user?.isInternal ? !!user.canDelete : true;

  // Chart Effect
  useEffect(() => {
    if (currentView === 'documents' && !currentFolder && !searchQuery && user && typeof Chart !== 'undefined') {
        if (pieChartRef.current) {
            if (pieChartInstance.current) pieChartInstance.current.destroy();
            const used = usedSpace; // MB
            const total = totalSpace; // MB
            const free = Math.max(0, total - used);
            const color = '#084CFF'; 

            pieChartInstance.current = new Chart(pieChartRef.current, {
                type: 'doughnut',
                data: {
                    labels: ['Usado', 'Livre'],
                    datasets: [{
                        data: [used, free],
                        backgroundColor: [color, '#E2E8F0'],
                        borderWidth: 0,
                        hoverOffset: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '70%',
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (context: any) => `${context.label}: ${formatStorageDisplay(context.raw)}`
                            }
                        }
                    }
                }
            });
        }

        if (barChartRef.current) {
            if (barChartInstance.current) barChartInstance.current.destroy();
            
            // Generate labels and data from monthlyUploads stats
            // Take last 12 entries or all if less
            const chartData = dashboardStats.monthlyUploads.slice(-12);
            
            const labels = chartData.map(m => {
                const [y, month] = m.month.split('-');
                const date = new Date(parseInt(y), parseInt(month) - 1, 1);
                return date.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
            });
            
            const dataCounts = chartData.map(m => m.count);

            barChartInstance.current = new Chart(barChartRef.current, {
                type: 'bar',
                data: {
                    labels: labels.length ? labels : ['Sem dados'],
                    datasets: [{
                        label: 'Arquivos',
                        data: dataCounts.length ? dataCounts : [0],
                        backgroundColor: '#084CFF',
                        borderRadius: 4,
                        barThickness: 'flex',
                        maxBarThickness: 30
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: { color: '#F1F5F9' },
                            ticks: { stepSize: 1 }
                        },
                        x: {
                            grid: { display: false }
                        }
                    },
                    plugins: {
                        legend: { display: false }
                    }
                }
            });
        }
    } else {
        if (pieChartInstance.current) pieChartInstance.current.destroy();
        if (barChartInstance.current) barChartInstance.current.destroy();
    }
  }, [currentView, currentFolder, searchQuery, user, usedSpace, totalSpace, dashboardStats]);

  const handleLogout = () => {
    localStorage.removeItem('kivoSessao');
    localStorage.removeItem('kivo_current_user');
    navigate('/login');
  };
  
  const getBreadcrumbs = () => {
      const crumbs: Folder[] = [];
      let curr = currentFolder;
      while (curr) {
          crumbs.unshift(curr);
          if (curr.parentId) {
              curr = folders.find(f => f.id === curr!.parentId) || null;
          } else {
              curr = null;
          }
      }
      return crumbs;
  };

  // --- SUPABASE UTILS ---
  const sanitizeFileName = (name: string) => {
    return name.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") 
      .replace(/\s+/g, '_')            
      .replace(/[^a-zA-Z0-9._-]/g, ''); 
  };

  const uploadFileToSupabase = async (file: File, folderId: string | null): Promise<string> => {
    const sanitizedName = sanitizeFileName(file.name);
    const safeFolder = folderId || 'root';
    const filePath = `${safeFolder}/${Date.now()}_${sanitizedName}`;
    
    const { data, error } = await supabase.storage
      .from('documentos')
      .upload(filePath, file);

    if (error) {
      throw error;
    }

    return filePath;
  };

  const downloadFileFromSupabase = async (path: string): Promise<Blob> => {
    const { data, error } = await supabase.storage
      .from('documentos')
      .download(path);

    if (error) {
      throw error;
    }

    return data;
  };

  // --- UPLOAD HANDLERS ---
  
  const handleUploadClick = () => {
    setPendingFiles([]);
    setIsSavingUpload(false);
    setIsUploadModalOpen(true);
  };

  // Add files to the pending list
  const processFiles = (fileList: FileList) => {
    const newFiles: PendingFile[] = Array.from(fileList).map(file => {
      const nameParts = file.name.split('.');
      if (nameParts.length > 1) nameParts.pop();
      const baseName = nameParts.join('.');
      const today = new Date().toISOString().split('T')[0];

      return {
        uid: Math.random().toString(36).substring(2) + Date.now(),
        file: file,
        originalName: file.name,
        displayName: baseName, 
        date: today, 
        size: formatBytes(file.size),
        status: 'pending'
      };
    });
    
    setPendingFiles(prev => [...prev, ...newFiles]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
        processFiles(e.target.files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        processFiles(e.dataTransfer.files);
    }
  };

  const updatePendingFile = (uid: string, field: 'displayName', value: string) => {
    setPendingFiles(prev => prev.map(f => 
      f.uid === uid ? { ...f, [field]: value } : f
    ));
  };

  const removePendingFile = (uid: string) => {
    setPendingFiles(prev => prev.filter(f => f.uid !== uid));
  };

  // --- SAVE UPLOAD ---
  const handleSaveUpload = async () => {
    if (pendingFiles.length === 0) return;
    
    const invalid = pendingFiles.some(f => !f.displayName.trim());
    if (invalid) {
      alert("Por favor, preencha o nome de todos os arquivos.");
      return;
    }

    setIsSavingUpload(true);

    let successCount = 0;
    const results = [...pendingFiles];

    for (let i = 0; i < results.length; i++) {
      const item = results[i];
      if (item.status === 'success') continue; 

      try {
        item.status = 'uploading';
        setPendingFiles([...results]);

        // VERIFICAR DUPLICIDADE DE NOME NA MESMA PASTA
        const targetFolderId = currentFolder ? currentFolder.id : null;
        
        let duplicateQuery = supabase
            .from('arquivos')
            .select('id')
            .eq('nome_exibicao', item.displayName)
            .eq('user_id', user?.id);

        if (targetFolderId) {
            duplicateQuery = duplicateQuery.eq('id_da_pasta', targetFolderId);
        } else {
            duplicateQuery = duplicateQuery.is('id_da_pasta', null);
        }

        const { data: duplicates, error: dupError } = await duplicateQuery;

        if (dupError) throw dupError;

        if (duplicates && duplicates.length > 0) {
            throw new Error("Já existe um arquivo com esse nome nesta pasta. Renomeie o arquivo.");
        }

        // 1. Upload to Storage
        const storagePath = await uploadFileToSupabase(item.file, currentFolder ? currentFolder.id : null);

        // 2. Insert into Database
        const { error: dbError } = await supabase.from('arquivos').insert({
          id_da_pasta: currentFolder ? currentFolder.id : null, 
          user_id: user?.id, 
          nome_exibicao: item.displayName,       
          documento_data: item.date,             
          storage_path: storagePath,             
          mime_type: item.file.type,
          size: item.file.size // Saves as integer bytes
        });

        if (dbError) throw dbError;

        item.status = 'success';
        successCount++;

      } catch (err: any) {
        console.error("Upload error details:", err);
        const errMsg = getErrorMessage(err);
        item.status = 'error';
        item.errorMessage = errMsg;
        addToast(`Erro ao salvar ${item.originalName}: ${errMsg}`, "error");
      }
      
      setPendingFiles([...results]);
    }

    setIsSavingUpload(false);

    if (successCount === results.length) {
      addToast(`${successCount} arquivos salvos com sucesso!`, "success");
      setIsUploadModalOpen(false);
      setPendingFiles([]);
      fetchFiles(); 
      fetchDashboardStats(); // Refresh global stats
    } else if (successCount > 0) {
      alert("Alguns arquivos foram salvos, mas outros falharam. Verifique os erros.");
      fetchFiles();
      fetchDashboardStats();
    }
  };


  // --- DOWNLOAD HANDLER ---
  const handleDownloadFile = async (item: FileDoc) => {
    if (!item.url) {
        alert("Arquivo não encontrado.");
        return;
    }

    try {
        // If legacy base64
        if (item.url.startsWith('data:')) {
            const link = document.createElement('a');
            link.href = item.url;
            link.download = item.name;
            document.body.appendChild(link);
            link.click();
            setTimeout(() => document.body.removeChild(link), 100);
        } else {
            const blob = await downloadFileFromSupabase(item.url);
            const blobUrl = window.URL.createObjectURL(blob);
            
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = item.name;
            document.body.appendChild(link);
            link.click();
            
            setTimeout(() => {
                document.body.removeChild(link);
                window.URL.revokeObjectURL(blobUrl);
            }, 100);
        }

    } catch (err) {
        console.error("Erro no download:", err);
        addToast(`Erro ao baixar o arquivo: ${getErrorMessage(err)}`, "error");
    }
  };

  // --- ZIP DOWNLOAD LOGIC ---
  const handleDownloadFolderAsZip = async () => {
    if (!currentFolder) return;
    
    if (currentViewFiles.length === 0) {
        alert("Não há arquivos nesta pasta para gerar o backup.");
        return;
    }

    setIsZipping(true);

    try {
        const zip = new JSZip();

        // Process files sequentially to fetch content and add to ZIP
        for (const file of currentViewFiles) {
            if (!file.url) continue;

            try {
                let fileName = file.name;
                
                // 1. Retrieve Content
                if (file.url.startsWith('data:')) {
                    // Legacy Base64 handling
                    const parts = file.url.split(',');
                    const base64Data = parts.length > 1 ? parts[1] : parts[0];
                    zip.file(fileName, base64Data, { base64: true });
                } else {
                    // Supabase Storage Download
                    const { data, error } = await supabase.storage
                        .from('documentos')
                        .download(file.url);

                    if (error) {
                        console.error(`Erro ao baixar arquivo ${fileName}:`, error);
                        continue; // Skip this file if download fails
                    }

                    if (data) {
                        // 2. Restore Extension
                        // Try to extract extension from the storage path (which preserves original filename)
                        // storage_path format: folderId/timestamp_filename.ext
                        const lastDotIndex = file.url.lastIndexOf('.');
                        if (lastDotIndex !== -1) {
                            const ext = file.url.substring(lastDotIndex); // e.g. ".pdf"
                            // If the display name (file.name) does not end with this extension, append it
                            if (!fileName.toLowerCase().endsWith(ext.toLowerCase())) {
                                fileName += ext;
                            }
                        }

                        // 3. Add Blob to ZIP
                        zip.file(fileName, data);
                    }
                }
            } catch (innerError) {
                console.error(`Erro ao processar arquivo ${file.name} para o ZIP:`, innerError);
            }
        }

        // Generate and Download ZIP
        const content = await zip.generateAsync({ type: "blob" });
        const zipName = `${currentFolder.name}.zip`;

        const link = document.createElement('a');
        const url = window.URL.createObjectURL(content);
        link.href = url;
        link.download = zipName;
        document.body.appendChild(link);
        link.click();
        
        setTimeout(() => {
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        }, 100);

    } catch (error) {
        console.error("Erro ao gerar zip", error);
        addToast("Erro ao gerar o backup (ZIP).", "error");
    } finally {
        setIsZipping(false);
    }
  };

  const getFolderName = (folderId: string | null) => {
    if (!folderId) return 'Início';
    const f = folders.find(fo => fo.id === folderId);
    return f ? f.name : 'Desconhecida';
  };

  const handleFileClick = (file: FileDoc) => {
    handleDownloadFile(file);
  };

  // --- NEW FOLDER LOGIC (SUPABASE) ---
  const handleCreateNewFolderClick = () => {
    setNewFolderName('');
    setCreateError('');
    setIsCreateFolderModalOpen(true);
  };

  const handleSaveNewFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    
    if (!user) {
        setCreateError("Sessão inválida. Tente fazer login novamente.");
        return;
    }

    const trimmedName = newFolderName.trim();
    if (!trimmedName) {
        setCreateError("O nome da pasta é obrigatório.");
        return;
    }

    const targetParentId = currentFolder ? currentFolder.id : null;
    
    // Validação de Duplicidade (Case Insensitive)
    const duplicate = folders.some(f => 
        f.parentId === targetParentId && 
        f.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (duplicate) {
        setCreateError("Já existe uma pasta com esse nome neste local.");
        return;
    }

    try {
        const { data, error } = await supabase
            .from('pastas')
            .insert({
                name: trimmedName,
                parent_id: targetParentId,
                user_id: user.id
            })
            .select()
            .single();

        if (error) throw error;

        // Atualizar UI Imediatamente
        const newFolder: Folder = {
            id: data.id,
            name: data.name,
            parentId: data.parent_id,
            userId: data.user_id,
            createdAt: data.created_at
        };

        setFolders(prev => [...prev, newFolder]);
        
        // Atualizar contadores
        fetchDashboardStats();

        addToast("Pasta criada com sucesso.");
        setIsCreateFolderModalOpen(false);
        setNewFolderName('');

        if (user.isInternal && user.internalId) {
             const newAllowedIds = [...(user.allowedFolderIds || []), data.id];
             setUser({ ...user, allowedFolderIds: newAllowedIds });
             
             const storedInternal = localStorage.getItem('docbox_internal_users');
             if (storedInternal) {
                 try {
                     const internalList = JSON.parse(storedInternal);
                     const updatedInternalList = internalList.map((u: any) => {
                         if (u.id === user.internalId) {
                             return { ...u, allowedFolderIds: [...(u.allowedFolderIds || []), data.id] };
                         }
                         return u;
                     });
                     localStorage.setItem('docbox_internal_users', JSON.stringify(updatedInternalList));
                     setInternalUsers(updatedInternalList);
                 } catch (err) {
                     console.error("Error updating internal permissions locally", err);
                 }
             }
             const sessionUser = { ...user, allowedFolderIds: newAllowedIds };
             localStorage.setItem('kivo_current_user', JSON.stringify(sessionUser));
        }

    } catch (err: any) {
        console.error("Erro ao criar pasta:", err);
        setCreateError(getErrorMessage(err));
    }
  };

  // --- RENAME/DELETE HANDLERS (SUPABASE) ---
  const handleOpenRename = (e: React.MouseEvent, item: Folder) => {
    e.stopPropagation();
    setFolderToRename(item);
    setRenameFolderName(item.name);
    setRenameError('');
    setIsRenameModalOpen(true);
  };

  const handleSaveRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderToRename) return;

    setRenameError('');
    const trimmedName = renameFolderName.trim();
    
    if (!trimmedName) {
        setRenameError("O nome da pasta não pode estar vazio.");
        return;
    }

    const exists = currentViewFolders.some(f => 
        f.id !== folderToRename.id && 
        f.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (exists) {
        setRenameError("Já existe uma pasta com esse nome. Por favor, escolha outro nome.");
        return;
    }

    try {
        const { error } = await supabase
            .from('pastas')
            .update({ name: trimmedName })
            .eq('id', folderToRename.id);

        if (error) throw error;

        setFolders(prev => prev.map(f => f.id === folderToRename.id ? {...f, name: trimmedName} : f));
        
        setIsRenameModalOpen(false);
        setFolderToRename(null);
        addToast("Pasta renomeada com sucesso.");

    } catch (err) {
        console.error("Erro ao renomear pasta:", err);
        setRenameError(`Erro ao salvar alterações: ${getErrorMessage(err)}`);
    }
  };

  const handleOpenRenameFile = (item: FileDoc) => {
    setFileToRename(item);
    setRenameFileName(item.name);
    setRenameFileError('');
    setIsRenameFileModalOpen(true);
  };

  const handleSaveRenameFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileToRename) return;

    setRenameFileError('');
    const trimmedName = renameFileName.trim();

    if (!trimmedName) {
      setRenameFileError("O nome do arquivo não pode estar vazio.");
      return;
    }

    const exists = currentViewFiles.some(f => 
      f.id !== fileToRename.id &&
      f.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (exists) {
      setRenameFileError("Já existe um arquivo com esse nome nesta pasta. Escolha outro nome.");
      return;
    }

    try {
      const { error } = await supabase
        .from('arquivos')
        .update({ nome_exibicao: trimmedName }) 
        .eq('id', fileToRename.id);

      if (error) throw error;

      setFiles(prev => prev.map(f => f.id === fileToRename.id ? {...f, name: trimmedName} : f));
      
      setIsRenameFileModalOpen(false);
      setFileToRename(null);
      addToast("Arquivo renomeado com sucesso.");

    } catch (err: any) {
      console.error("Error renaming file:", err);
      setRenameFileError(`Erro ao salvar no banco de dados: ${getErrorMessage(err)}`);
    }
  };

  const handleOpenDelete = (e: React.MouseEvent, item: Folder) => {
    e.stopPropagation();
    setFolderToDelete(item);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteFolder = async () => {
      if (!folderToDelete) return;
      
      try {
          const { error } = await supabase
            .from('pastas')
            .delete()
            .eq('id', folderToDelete.id);
            
          if (error) throw error;

          setFolders(prev => prev.filter(f => f.id !== folderToDelete.id));
          fetchDashboardStats();
          
          setIsDeleteModalOpen(false);
          setFolderToDelete(null);
          addToast("Pasta excluída com sucesso.");
      } catch (err) {
          console.error("Erro ao excluir pasta:", err);
          addToast(`Erro ao excluir pasta: ${getErrorMessage(err)}`, "error");
      }
  };

  const handleOpenDeleteFile = (item: FileDoc) => {
    setFileToDelete(item);
    setIsDeleteFileModalOpen(true);
  };

  const handleConfirmDeleteFile = async () => {
    if (!fileToDelete) return;

    try {
      // Remove from Storage
      if (fileToDelete.url && !fileToDelete.url.startsWith('data:')) {
         const { error: storageError } = await supabase.storage.from('documentos').remove([fileToDelete.url]);
         if (storageError) console.error("Storage delete error:", storageError);
      }

      // Remove from DB
      const { error } = await supabase.from('arquivos').delete().eq('id', fileToDelete.id);
      if (error) throw error;

      setFiles(prev => prev.filter(f => f.id !== fileToDelete.id));
      fetchDashboardStats();

      setIsDeleteFileModalOpen(false);
      setFileToDelete(null);
      addToast("Arquivo excluído com sucesso.");

    } catch (err: any) {
      console.error("Error deleting file:", err);
      addToast(`Erro ao excluir arquivo: ${getErrorMessage(err)}`, "error");
    }
  };

  const getLastUploadDate = () => {
    if (dashboardStats.lastUpload) {
        const d = new Date(dashboardStats.lastUpload);
        return `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}`;
    }
    return dashboardStats.fileCount > 0 ? 'Recente' : 'Nenhum envio';
  };

  // ... (Rest of User Management Handlers remain unchanged) ...
  // [Truncated for brevity, assuming they are preserved]
  const handleOpenUserModal = (u?: InternalUser) => {
    if (u) {
        setEditingInternalUser(u);
        setUserFormData({
            name: u.name,
            email: u.email,
            password: u.password,
            confirmPassword: u.password,
            status: u.status,
            allowedFolderIds: u.allowedFolderIds || [],
            canRename: u.canRename === true, 
            canDelete: u.canDelete === true
        });
    } else {
        setEditingInternalUser(null);
        setUserFormData({
            name: '',
            email: '',
            password: '',
            confirmPassword: '',
            status: 'Ativo',
            allowedFolderIds: [],
            canRename: null,
            canDelete: null
        });
    }
    setFieldErrors({ name: '', email: '', password: '', confirmPassword: '', folders: '', rename: '', delete: '' });
    setUserCreationError(''); 
    setIsUserModalOpen(true);
  };

  const handleSaveInternalUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserCreationError(''); 

    let errors = { name: '', email: '', password: '', confirmPassword: '', folders: '', rename: '', delete: '' };
    let hasError = false;

    if (!userFormData.name.trim()) { errors.name = 'Nome é obrigatório'; hasError = true; }
    if (!userFormData.email.trim()) { errors.email = 'E-mail é obrigatório'; hasError = true; }
    if (!userFormData.password.trim()) { errors.password = 'Senha é obrigatória'; hasError = true; }
    if (!editingInternalUser && userFormData.password !== userFormData.confirmPassword) { 
        errors.confirmPassword = 'As senhas não coincidem'; 
        hasError = true; 
    }
    
    if (userFormData.canRename === null) { errors.rename = 'Selecione uma opção.'; hasError = true; }
    if (userFormData.canDelete === null) { errors.delete = 'Selecione uma opção.'; hasError = true; }
    if (userFormData.allowedFolderIds.length === 0) { errors.folders = 'Selecione pelo menos uma pasta.'; hasError = true; }

    if (hasError) { setFieldErrors(errors); return; }

    // CHECK LIMITS
    if (user && !editingInternalUser) {
        const myCurrentUsers = internalUsers.filter(u => u.clientId === user.id);
        
        const planLimits: Record<string, number> = {
            'Kivo Free': 1,
            'Kivo Bronze': 3,
            'Kivo Prata': 5,
            'Kivo Ouro': 10,
            'Kivo Diamante': user.maxUsers ?? 99999
        };
        
        const currentPlan = user.plano || 'Kivo Free';
        const effectiveLimit = planLimits[currentPlan] !== undefined ? planLimits[currentPlan] : 1;

        if (myCurrentUsers.length >= effectiveLimit) {
            setUserCreationError(`Limite de usuários do seu plano atingido (${effectiveLimit} usuário${effectiveLimit > 1 ? 's' : ''}). Faça upgrade para adicionar mais.`);
            return;
        }
    }

    const emailExists = internalUsers.some(u => 
        u.email.toLowerCase() === userFormData.email.toLowerCase() && 
        u.id !== editingInternalUser?.id
    );
    if (emailExists) {
        setFieldErrors({ ...errors, email: 'Este e-mail já está em uso.' });
        return;
    }

    let updatedList;
    if (editingInternalUser) {
        updatedList = internalUsers.map(u => u.id === editingInternalUser.id ? {
            ...u,
            ...userFormData,
            canRename: !!userFormData.canRename,
            canDelete: !!userFormData.canDelete,
            active: userFormData.status === 'Ativo'
        } : u);
        addToast("Usuário atualizado com sucesso.");
    } else {
        // NEW USER CREATION
        const newUser: InternalUser = {
            id: Date.now().toString(),
            clientId: user!.id,
            ...userFormData,
            canRename: !!userFormData.canRename,
            canDelete: !!userFormData.canDelete,
            active: userFormData.status === 'Ativo',
            createdAt: new Date().toISOString()
        };
        updatedList = [...internalUsers, newUser];

        // SYNC WITH SUPABASE (DB Only)
        const { error } = await supabase.from('internal_users').insert({
            client_id: user!.id,
            name: userFormData.name,
            email: userFormData.email,
            password: userFormData.password,
            status: userFormData.status,
            active: userFormData.status === 'Ativo',
            allowed_folder_ids: userFormData.allowedFolderIds,
            can_rename: !!userFormData.canRename,
            can_delete: !!userFormData.canDelete
        });
        
        if (error) {
            console.error("Supabase sync failed:", error);
        }

        addToast("Usuário criado com sucesso.");
    }

    setInternalUsers(updatedList);
    localStorage.setItem('docbox_internal_users', JSON.stringify(updatedList));
    setIsUserModalOpen(false);
  };

  const handleOpenDeleteUser = (u: InternalUser) => {
    setInternalUserToDelete(u);
    setIsDeleteUserModalOpen(true);
  };

  const handleConfirmDeleteUser = () => {
    if (internalUserToDelete) {
        const updated = internalUsers.filter(u => u.id !== internalUserToDelete.id);
        setInternalUsers(updated);
        localStorage.setItem('docbox_internal_users', JSON.stringify(updated));
        setInternalUserToDelete(null);
        setIsDeleteUserModalOpen(false);
        addToast("Usuário excluído com sucesso.");
    }
  };

  const handleToggleFolderPermission = (folderId: string) => {
    setUserFormData(prev => {
        if (prev.allowedFolderIds.includes(folderId)) {
            return { ...prev, allowedFolderIds: prev.allowedFolderIds.filter(id => id !== folderId) };
        } else {
            return { ...prev, allowedFolderIds: [...prev.allowedFolderIds, folderId] };
        }
    });
    setFieldErrors(prev => ({ ...prev, folders: '' }));
  };

  const handleOpenChangePassword = () => {
    setPasswordForm({ current: '', new: '', confirm: '' });
    setPasswordErrors({ current: '', new: '', confirm: '' });
    setShowPasswords({ current: false, new: false, confirm: false }); 
    setIsChangePasswordModalOpen(true);
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordErrors({ current: '', new: '', confirm: '' }); 
    
    if (!passwordForm.current) {
        setPasswordErrors(prev => ({ ...prev, current: 'Digite a senha atual.' }));
        return;
    }
    if (passwordForm.new.length < 6) {
        setPasswordErrors(prev => ({ ...prev, new: 'A senha deve ter no mínimo 6 caracteres.' }));
        return;
    }
    if (passwordForm.new !== passwordForm.confirm) {
        setPasswordErrors(prev => ({ ...prev, confirm: 'As senhas não coincidem.' }));
        return;
    }
    
    if (user?.isInternal && user.internalId) {
        const stored = localStorage.getItem('docbox_internal_users');
        if (stored) {
             const internalList = JSON.parse(stored);
             const targetUserIndex = internalList.findIndex((u: any) => u.id === user.internalId);
             
             if (targetUserIndex === -1) {
                 setPasswordErrors(prev => ({ ...prev, current: 'Usuário não encontrado.' }));
                 return;
             }

             const targetUser = internalList[targetUserIndex];

             if (targetUser.password !== passwordForm.current) {
                 setPasswordErrors(prev => ({ ...prev, current: 'Senha atual incorreta.' }));
                 return;
             }

             const updatedUser = { ...targetUser, password: passwordForm.new };
             const updatedList = [...internalList];
             updatedList[targetUserIndex] = updatedUser;

             localStorage.setItem('docbox_internal_users', JSON.stringify(updatedList));
             setInternalUsers(updatedList);
        }
    } else if (user) {
        const storedUsers = localStorage.getItem('docbox_users');
        if (storedUsers) {
            const usersList = JSON.parse(storedUsers);
            const targetUserIndex = usersList.findIndex((u: any) => u.id === user.id);
            
            if (targetUserIndex === -1) {
                 setPasswordErrors(prev => ({ ...prev, current: 'Usuário não encontrado.' }));
                 return;
            }

            const targetUser = usersList[targetUserIndex];

            if (targetUser.senhaInicial !== passwordForm.current) {
                setPasswordErrors(prev => ({ ...prev, current: 'Senha atual incorreta.' }));
                return;
            }

            const updatedUser = { ...targetUser, senhaInicial: passwordForm.new };
            const updatedList = [...usersList];
            updatedList[targetUserIndex] = updatedUser;

            localStorage.setItem('docbox_users', JSON.stringify(updatedList));
            
            const sessionUserStr = localStorage.getItem('kivo_current_user');
            if (sessionUserStr) {
                 const sessionUser = JSON.parse(sessionUserStr);
                 if (sessionUser.id === user.id) {
                     sessionUser.senhaInicial = passwordForm.new;
                     localStorage.setItem('kivo_current_user', JSON.stringify(sessionUser));
                 }
            }
        }
    }

    addToast("Senha alterada com sucesso!");
    setIsChangePasswordModalOpen(false);
  };

  const handlePageChange = (pageNumber: number) => {
    setCurrentPage(pageNumber);
  };

  const togglePasswordVisibility = (field: 'current' | 'new' | 'confirm') => {
    setShowPasswords(prev => ({ ...prev, [field]: !prev[field] }));
  };

  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden">
      {/* ... (Sidebar and Layout identical to previous) ... */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col flex-shrink-0 z-20">
        <div 
          onClick={() => { setCurrentView('documents'); setCurrentFolder(null); }}
          className="flex flex-col items-center justify-center pt-8 pb-6 cursor-pointer hover:opacity-80 transition-opacity"
        >
            <div className="w-16 h-16 bg-[#084CFF] rounded-2xl flex items-center justify-center shadow-lg shadow-blue-200 mb-4">
                <Cloud className="w-10 h-10 text-white fill-white" />
            </div>
            <span className="text-2xl font-extrabold text-[#084CFF] tracking-tight">{APP_NAME}</span>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-2">
            <button 
                onClick={() => { setCurrentView('documents'); setCurrentFolder(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${
                    currentView === 'documents' 
                    ? 'bg-blue-50 text-[#084CFF] shadow-sm' 
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
            >
                <FolderIcon className={`w-5 h-5 ${currentView === 'documents' ? 'text-[#084CFF]' : 'text-slate-400'}`} />
                Minhas Pastas
            </button>

            {!user?.isInternal && (
              <button 
                  onClick={() => setCurrentView('users')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${
                      currentView === 'users' 
                      ? 'bg-blue-50 text-[#084CFF] shadow-sm' 
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
              >
                  <Users className={`w-5 h-5 ${currentView === 'users' ? 'text-[#084CFF]' : 'text-slate-400'}`} />
                  Gerenciar Usuários
              </button>
            )}
        </nav>

        <div className="p-4 bg-slate-50 m-3 rounded-2xl border border-slate-100">
            <div className="flex items-center gap-2 text-slate-700 font-bold mb-2">
                <HardDrive className="w-5 h-5 text-[#084CFF]" />
                <span className="text-sm">Armazenamento</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2 mb-2 overflow-hidden">
                <div 
                    className={`${progressBarColor} h-2 rounded-full transition-all duration-500`} 
                    style={{ width: `${usagePercent}%` }}
                ></div>
            </div>
            <div className="flex flex-col gap-0.5 mt-2">
                <p className="text-xs font-bold text-[#084CFF]">
                    Plano atual: {planName}
                </p>
                <p className="text-xs text-slate-500 font-medium">
                    {formatStorageDisplay(usedSpace)} de {formatStorageDisplay(totalSpace)} utilizados
                </p>
            </div>
            <a 
                href="https://wa.me/5581998591594?text=Ol%C3%A1!%20Gostaria%20de%20fazer%20um%20upgrade%20do%20meu%20plano.%20Pode%20me%20informar%20as%20op%C3%A7%C3%B5es%3F"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 w-full py-1.5 text-xs font-bold text-[#084CFF] border border-[#084CFF] rounded-lg hover:bg-blue-50 transition-colors block text-center"
            >
                Fazer Upgrade
            </a>
        </div>
      </aside>

      <div className="flex-1 flex flex-col h-screen overflow-hidden bg-slate-50">
        <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between flex-shrink-0">
            <h1 className="text-2xl font-bold text-slate-800">Minha Nuvem KIVO</h1>
            
            <div className="flex items-center gap-6">
                {user && (
                    <div className="text-right">
                        <p className="text-lg font-bold text-slate-900">{user.nomeEmpresa}</p>
                        <p className="text-sm font-bold text-slate-500">{user.nomeUsuario}</p>
                    </div>
                )}

                <button
                    onClick={handleOpenChangePassword}
                    className="flex items-center gap-2 text-slate-500 hover:text-[#084CFF] font-medium transition-colors"
                    title="Alterar senha"
                >
                    <KeyRound className="w-5 h-5" />
                    <span className="hidden md:inline">Mudar senha</span>
                </button>

                <div className="h-8 w-[1px] bg-slate-200"></div>
                
                <button 
                    onClick={handleLogout}
                    className="flex items-center gap-2 text-slate-500 hover:text-red-600 font-medium transition-colors"
                >
                    <LogOut className="w-5 h-5" />
                    <span className="hidden md:inline">Sair</span>
                </button>
            </div>
        </header>

        <main className="flex-1 overflow-y-auto p-8 relative">
            {currentView === 'documents' && (
                <>
                    {/* ... (Breadcrumbs and Actions) ... */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                        <div className="flex-1 w-full md:w-auto">
                            <div className="flex items-center gap-2 overflow-x-auto text-sm text-slate-500 mb-3">
                                <button 
                                    onClick={() => setCurrentFolder(null)}
                                    className={`flex items-center gap-1 hover:text-[#084CFF] transition-colors ${!currentFolder ? 'font-bold text-[#084CFF]' : ''}`}
                                >
                                    <Home className="w-4 h-4" />
                                    Início
                                </button>
                                {getBreadcrumbs().map((crumb) => (
                                    <React.Fragment key={crumb.id}>
                                        <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
                                        <button
                                            onClick={() => setCurrentFolder(crumb)}
                                            className={`hover:text-[#084CFF] whitespace-nowrap transition-colors ${crumb.id === currentFolder?.id ? 'font-bold text-[#084CFF]' : ''}`}
                                        >
                                            {crumb.name}
                                        </button>
                                    </React.Fragment>
                                ))}
                            </div>
                            
                            <div className="relative w-full md:w-96">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                                <input 
                                    type="text"
                                    placeholder="Pesquisar arquivos..."
                                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-[#084CFF] outline-none text-sm"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex items-center gap-3 w-full md:w-auto mt-4 md:mt-0">
                            <button 
                                onClick={handleCreateNewFolderClick}
                                className="flex items-center justify-center gap-2 px-6 py-3 bg-white border-2 border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-50 hover:border-[#084CFF] hover:text-[#084CFF] transition-all shadow-sm text-base"
                            >
                                <Plus className="w-5 h-5" />
                                Nova Pasta
                            </button>
                            
                            {currentFolder && currentViewFiles.length > 0 && (
                                <button 
                                    onClick={handleDownloadFolderAsZip}
                                    disabled={isZipping}
                                    className={`flex items-center justify-center gap-2 px-6 py-3 font-bold rounded-xl transition-all shadow-lg text-base text-white
                                        ${isZipping 
                                            ? 'bg-blue-400 cursor-wait' 
                                            : 'bg-[#084CFF] hover:bg-blue-700 shadow-blue-200'
                                        }
                                    `}
                                >
                                    <Archive className="w-5 h-5" />
                                    {isZipping ? 'Gerando backup...' : 'Baixar esta pasta (.zip)'}
                                </button>
                            )}

                            {currentFolder && (
                                <button 
                                    onClick={handleUploadClick}
                                    className="flex items-center justify-center gap-2 px-6 py-3 bg-[#084CFF] text-white font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 text-base"
                                >
                                    <Upload className="w-5 h-5" />
                                    Upload
                                </button>
                            )}
                        </div>
                    </div>

                    {!searchQuery && (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 mb-10">
                        {currentViewFolders.map(folder => (
                            <div 
                                key={folder.id}
                                onClick={() => setCurrentFolder(folder)}
                                className="group bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:shadow-md hover:border-[#084CFF] transition-all cursor-pointer flex flex-col items-center gap-4 relative"
                            >
                                <div className="w-20 h-20 bg-blue-50 rounded-full flex items-center justify-center mb-2 group-hover:bg-blue-100 transition-colors">
                                <FolderIcon className="w-10 h-10 text-[#084CFF] fill-blue-50" />
                                </div>
                                
                                <div className="w-full flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                                <span className="font-bold text-lg text-[#084CFF] truncate flex-1" title={folder.name}>
                                    {folder.name}
                                </span>

                                <div className="flex items-center gap-1">
                                    {canRename && (
                                        <button 
                                            onClick={(e) => handleOpenRename(e, folder)} 
                                            className="p-2 text-slate-400 hover:text-[#084CFF] hover:bg-blue-50 rounded-lg transition-all"
                                            title="Renomear pasta"
                                        >
                                            <Pencil className="w-5 h-5" />
                                        </button>
                                    )}
                                    {canDelete && (
                                        <button 
                                            onClick={(e) => handleOpenDelete(e, folder)} 
                                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                            title="Excluir pasta"
                                        >
                                            <Trash2 className="w-5 h-5" />
                                        </button>
                                    )}
                                </div>
                                </div>
                            </div>
                        ))}
                        </div>
                    )}

                    {!currentFolder && !searchQuery && (
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col relative overflow-hidden">
                           <div className="flex items-center gap-2 mb-4">
                              <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-[#084CFF]">
                                <PieChart className="w-5 h-5" />
                              </div>
                              <h3 className="font-bold text-slate-800 text-lg">Uso do Espaço</h3>
                           </div>
                           <div className="flex-1 min-h-[180px] relative">
                             <canvas ref={pieChartRef}></canvas>
                           </div>
                           <div className="text-center mt-4">
                              <p className="text-lg font-bold text-slate-800">
                                {formatStorageDisplay(usedSpace)} <span className="text-sm font-medium text-slate-400">de {formatStorageDisplay(totalSpace)} utilizados</span>
                              </p>
                              <p className="text-xs font-bold mt-1 text-[#084CFF] uppercase tracking-wide">
                                Plano atual: {planName}
                              </p>
                           </div>
                        </div>

                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col relative overflow-hidden">
                           <div className="flex items-center gap-2 mb-4">
                              <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-[#084CFF]">
                                <BarChart3 className="w-5 h-5" />
                              </div>
                              <h3 className="font-bold text-slate-800 text-lg">Uploads por Mês</h3>
                           </div>
                           <div className="flex-1 min-h-[180px] w-full relative">
                             <canvas ref={barChartRef}></canvas>
                           </div>
                           <p className="text-center text-xs text-slate-400 mt-4">Últimos 12 meses de atividade</p>
                        </div>

                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
                           <div className="flex items-center gap-2 mb-6">
                              <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-[#084CFF]">
                                <Calendar className="w-5 h-5" />
                              </div>
                              <h3 className="font-bold text-slate-800 text-lg">Resumo da Nuvem</h3>
                           </div>
                           
                           <div className="space-y-4 flex-1">
                              <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                <span className="text-slate-500 font-medium">Plano Atual</span>
                                <span className="font-bold text-[#084CFF] bg-blue-50 px-3 py-1 rounded-full text-sm">
                                  {user?.plano || 'Básico'}
                                </span>
                              </div>
                              
                              <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                <span className="text-slate-500 font-medium">Total de Pastas</span>
                                <span className="font-bold text-slate-800">{dashboardStats.folderCount}</span>
                              </div>
                              
                              <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                <span className="text-slate-500 font-medium">Total de Arquivos</span>
                                <span className="font-bold text-slate-800">{dashboardStats.fileCount}</span>
                              </div>

                              <div className="flex justify-between items-center py-2">
                                <span className="text-slate-500 font-medium">Último Upload</span>
                                <span className="font-bold text-slate-700 text-sm">{getLastUploadDate()}</span>
                              </div>
                           </div>
                        </div>
                      </div>
                    )}

                    {/* ... (File List Table) ... */}
                    {(currentFolder || searchQuery) && (
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-10">
                            <table className="w-full text-left text-slate-600">
                                <thead className="bg-slate-50 border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-500">
                                    <tr>
                                        <th className="px-6 py-4">Nome</th>
                                        <th className="px-6 py-4">Local</th>
                                        <th className="px-6 py-4">Tamanho</th>
                                        <th className="px-6 py-4">Data</th>
                                        <th className="px-6 py-4 text-right">Ações</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {isLoadingFiles ? (
                                        <tr>
                                            <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                                                <div className="flex items-center justify-center gap-2">
                                                    <svg className="animate-spin h-5 w-5 text-slate-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                    </svg>
                                                    <p>Carregando arquivos...</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : currentViewFiles.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                                                <div className="flex flex-col items-center gap-2">
                                                    <FileText className="w-8 h-8 text-slate-200" />
                                                    <p>{searchQuery ? 'Nenhum arquivo encontrado para sua busca.' : (folders.length === 0 && files.length === 0 ? 'Sua nuvem está vazia.' : 'Nenhum arquivo encontrado.')}</p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        paginatedFiles.map(file => (
                                            <tr key={file.id} className="hover:bg-slate-50 transition-colors group">
                                                <td className="px-6 py-3 font-medium text-slate-800">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center text-[#084CFF] flex-shrink-0">
                                                            <FileText className="w-4 h-4" />
                                                        </div>
                                                        <span 
                                                            className="truncate max-w-[200px] cursor-pointer hover:text-[#084CFF] hover:underline" 
                                                            title={file.name}
                                                            onClick={() => handleFileClick(file)}
                                                        >
                                                            {file.name}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-3 text-slate-500">
                                                    <div className="flex items-center gap-2">
                                                        <FolderIcon className="w-3 h-3 text-slate-400" />
                                                        {getFolderName(file.folderId)}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-3">{file.size}</td>
                                                <td className="px-6 py-3">
                                                    {new Date(file.createdAt).toLocaleDateString('pt-BR')}
                                                </td>
                                                <td className="px-6 py-3 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        {canRename && (
                                                            <button 
                                                                onClick={() => handleOpenRenameFile(file)} 
                                                                className="p-1.5 hover:bg-slate-200 rounded text-slate-500"
                                                                title="Renomear"
                                                            >
                                                                <Pencil className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                        {canDelete && (
                                                            <button 
                                                                onClick={() => handleOpenDeleteFile(file)} 
                                                                className="p-1.5 hover:bg-red-50 rounded text-red-500"
                                                                title="Excluir"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>

                            {/* Pagination Controls */}
                            {totalPages > 1 && (
                                <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-center gap-2">
                                    <button
                                        onClick={() => handlePageChange(currentPage - 1)}
                                        disabled={currentPage === 1}
                                        className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-transparent text-slate-500"
                                    >
                                        <ChevronLeft className="w-4 h-4" />
                                    </button>
                                    
                                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                                        <button
                                            key={page}
                                            onClick={() => handlePageChange(page)}
                                            className={`w-8 h-8 rounded-lg text-sm font-bold transition-colors ${
                                                currentPage === page 
                                                    ? 'bg-[#084CFF] text-white' 
                                                    : 'text-slate-600 hover:bg-slate-100'
                                            }`}
                                        >
                                            {page}
                                        </button>
                                    ))}

                                    <button
                                        onClick={() => handlePageChange(currentPage + 1)}
                                        disabled={currentPage === totalUserPages}
                                        className="p-2 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:hover:bg-transparent text-slate-500"
                                    >
                                        <ChevronRight className="w-4 h-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {currentView === 'users' && !user?.isInternal && (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-10">
                     <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                        <div>
                            <h2 className="text-xl font-bold text-slate-800">Gerenciar Usuários da Equipe</h2>
                            <p className="text-sm text-slate-500 mt-1">Crie e gerencie os sub-usuários que terão acesso a pastas específicas.</p>
                        </div>
                        <button onClick={() => handleOpenUserModal()} className="flex items-center gap-2 px-6 py-3 bg-[#084CFF] text-white rounded-xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100">
                            <UserPlus className="w-5 h-5" /> Novo Usuário
                        </button>
                     </div>
                     <table className="w-full text-left text-slate-600">
                        {/* ... (User Table Headers & Body maintained) ... */}
                        <thead className="bg-slate-50 border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="px-6 py-4">Nome</th>
                                <th className="px-6 py-4">Email</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Ações</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                            {paginatedUsers.length === 0 ? (
                                <tr><td colSpan={4} className="px-6 py-8 text-center text-slate-500">Nenhum usuário cadastrado. Clique em "Novo Usuário" para começar.</td></tr>
                            ) : (
                                paginatedUsers.map(u => (
                                    <tr key={u.id} className="hover:bg-slate-50">
                                        <td className="px-6 py-3 font-medium text-slate-800">{u.name}</td>
                                        <td className="px-6 py-3">{u.email}</td>
                                        <td className="px-6 py-3">
                                            <span className={`px-2 py-1 rounded text-xs font-bold ${u.status === 'Ativo' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                                {u.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button onClick={() => handleOpenUserModal(u)} className="p-2 hover:bg-blue-50 text-[#084CFF] rounded" title="Editar Usuário"><Pencil className="w-4 h-4" /></button>
                                                <button onClick={() => handleOpenDeleteUser(u)} className="p-2 hover:bg-red-50 text-red-500 rounded" title="Excluir Usuário"><Trash2 className="w-4 h-4" /></button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                     </table>
                </div>
            )}

        </main>
      </div>

      {/* TOASTS AND MODALS */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none">
        {toasts.map(toast => (
            <div key={toast.id} className={`pointer-events-auto border shadow-lg rounded-xl p-4 flex items-center gap-3 min-w-[300px] max-w-sm animate-in slide-in-from-right-5 fade-in duration-300 ${toast.type === 'success' ? 'bg-emerald-50 border-emerald-100 shadow-emerald-100/50' : 'bg-red-50 border-red-100 shadow-red-100/50'}`}>
                <div className={`p-1.5 rounded-full flex-shrink-0 ${toast.type === 'success' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                    {toast.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                </div>
                <p className={`font-medium text-sm flex-1 ${toast.type === 'success' ? 'text-emerald-900' : 'text-red-900'}`}>{toast.message}</p>
                <button onClick={() => removeToast(toast.id)} className={`transition-colors p-1 ${toast.type === 'success' ? 'text-emerald-400 hover:text-emerald-700' : 'text-red-400 hover:text-red-700'}`}><X className="w-4 h-4" /></button>
            </div>
        ))}
      </div>

      {/* ... (All modals remain the same as previous) ... */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
                <div className="px-6 py-4 border-b flex justify-between items-center bg-slate-50">
                    <h3 className="text-lg font-bold text-slate-800">Upload de Arquivos</h3>
                    <button onClick={() => setIsUploadModalOpen(false)}><X className="w-5 h-5 text-slate-400 hover:text-slate-600" /></button>
                </div>
                <div className="p-6 overflow-y-auto flex-1">
                    <div className="mb-6">
                        <label onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop} className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${isDragOver ? 'bg-blue-50 border-[#084CFF]' : 'bg-slate-50 border-slate-300 hover:bg-slate-100'}`}>
                            <Cloud className={`w-8 h-8 mb-2 ${isDragOver ? 'text-[#084CFF]' : 'text-slate-400'}`} />
                            <p className="text-sm text-slate-500 font-medium">Clique para selecionar ou arraste arquivos</p>
                            <input type="file" className="hidden" multiple onChange={handleFileSelect} />
                        </label>
                    </div>
                    {pendingFiles.length > 0 && (
                        <div className="space-y-4">
                            <h4 className="text-sm font-bold text-slate-700">Arquivos ({pendingFiles.length})</h4>
                            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                              {pendingFiles.map((pf) => (
                                  <div key={pf.uid} className="p-4 bg-white hover:bg-slate-50 transition-colors">
                                      <div className="flex items-start gap-3 mb-3">
                                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${pf.status === 'error' ? 'bg-red-50 text-red-500' : pf.status === 'success' ? 'bg-emerald-50 text-emerald-500' : 'bg-blue-50 text-[#084CFF]'}`}><FileText className="w-5 h-5" /></div>
                                          <div className="flex-1 min-w-0">
                                              <div className="flex justify-between items-start">
                                                <div>
                                                  <p className="text-xs text-slate-400 truncate max-w-[300px]" title={pf.originalName}>Original: {pf.originalName}</p>
                                                  <p className="text-xs text-slate-400">{pf.size}</p>
                                                </div>
                                                <button onClick={() => removePendingFile(pf.uid)} className="text-slate-400 hover:text-red-500 p-1" disabled={isSavingUpload}><X className="w-4 h-4" /></button>
                                              </div>
                                          </div>
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                          <div>
                                              <label className="block text-xs font-semibold text-slate-600 mb-1">Nome de Exibição</label>
                                              <input type="text" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#084CFF] outline-none" value={pf.displayName} onChange={(e) => updatePendingFile(pf.uid, 'displayName', e.target.value)} disabled={isSavingUpload || pf.status === 'success'} />
                                          </div>
                                          <div>
                                              <label className="block text-xs font-semibold text-slate-600 mb-1">Data do Documento</label>
                                              <input type="text" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-slate-100 text-slate-500 cursor-not-allowed" value={pf.date} readOnly disabled />
                                          </div>
                                      </div>
                                      {pf.status === 'error' && <p className="text-xs text-red-500 mt-2 font-medium">{pf.errorMessage}</p>}
                                      {pf.status === 'uploading' && <div className="w-full bg-slate-100 h-1 mt-3 rounded-full overflow-hidden"><div className="h-full bg-[#084CFF] animate-pulse w-full"></div></div>}
                                      {pf.status === 'success' && <p className="text-xs text-emerald-600 mt-2 font-bold flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Salvo com sucesso</p>}
                                  </div>
                              ))}
                            </div>
                        </div>
                    )}
                </div>
                <div className="p-6 border-t bg-slate-50 flex gap-3">
                    <button onClick={() => setIsUploadModalOpen(false)} className="flex-1 p-3 border border-slate-300 rounded-xl font-bold text-slate-700 hover:bg-white transition-colors" disabled={isSavingUpload}>Cancelar</button>
                    <button onClick={handleSaveUpload} disabled={pendingFiles.length === 0 || isSavingUpload} className={`flex-1 p-3 text-white rounded-xl font-bold transition-all shadow-md flex items-center justify-center gap-2 ${pendingFiles.length === 0 || isSavingUpload ? 'bg-slate-300 cursor-not-allowed shadow-none' : 'bg-[#084CFF] hover:bg-blue-700'}`}>{isSavingUpload ? 'Salvando...' : 'Salvar Arquivos'}</button>
                </div>
            </div>
        </div>
      )}

      {/* Rest of modals (User, Rename, Delete etc) unchanged */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 flex flex-col max-h-[90vh]">
                <div className="flex justify-between items-center mb-6">
                   <h3 className="text-xl font-bold text-slate-800">{editingInternalUser ? 'Editar Usuário' : 'Novo Usuário'}</h3>
                   <button onClick={() => setIsUserModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
                </div>
                {userCreationError && <div className="mb-4 bg-red-50 text-red-600 p-3 rounded-xl text-sm flex items-start gap-2 border border-red-100"><AlertTriangle className="w-5 h-5 flex-shrink-0" /><p>{userCreationError}</p></div>}
                <form onSubmit={handleSaveInternalUser} className="space-y-4 overflow-y-auto pr-1">
                    {/* Form fields here (name, email, password, permissions) */}
                    <div><label className="block text-sm font-bold text-slate-700 mb-1">Nome Completo</label><input type="text" className={`w-full px-4 py-2.5 border rounded-xl outline-none focus:ring-2 focus:ring-[#084CFF] ${fieldErrors.name ? 'border-red-300' : 'border-slate-300'}`} placeholder="Ex: Maria Souza" value={userFormData.name} onChange={(e) => setUserFormData({...userFormData, name: e.target.value})} />{fieldErrors.name && <p className="text-red-500 text-xs mt-1">{fieldErrors.name}</p>}</div>
                    <div><label className="block text-sm font-bold text-slate-700 mb-1">E-mail de Acesso</label><input type="email" className={`w-full px-4 py-2.5 border rounded-xl outline-none focus:ring-2 focus:ring-[#084CFF] ${fieldErrors.email ? 'border-red-300' : 'border-slate-300'}`} placeholder="usuario@empresa.com" value={userFormData.email} onChange={(e) => setUserFormData({...userFormData, email: e.target.value})} />{fieldErrors.email && <p className="text-red-500 text-xs mt-1">{fieldErrors.email}</p>}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div><label className="block text-sm font-bold text-slate-700 mb-1">Senha</label><input type="password" className={`w-full px-4 py-2.5 border rounded-xl outline-none focus:ring-2 focus:ring-[#084CFF] ${fieldErrors.password ? 'border-red-300' : 'border-slate-300'}`} placeholder="••••••" value={userFormData.password} onChange={(e) => setUserFormData({...userFormData, password: e.target.value})} />{fieldErrors.password && <p className="text-red-500 text-xs mt-1">{fieldErrors.password}</p>}</div>
                        <div><label className="block text-sm font-bold text-slate-700 mb-1">Confirmar Senha</label><input type="password" className={`w-full px-4 py-2.5 border rounded-xl outline-none focus:ring-2 focus:ring-[#084CFF] ${fieldErrors.confirmPassword ? 'border-red-300' : 'border-slate-300'}`} placeholder="••••••" value={userFormData.confirmPassword} onChange={(e) => setUserFormData({...userFormData, confirmPassword: e.target.value})} disabled={!!editingInternalUser} />{fieldErrors.confirmPassword && <p className="text-red-500 text-xs mt-1">{fieldErrors.confirmPassword}</p>}</div>
                    </div>
                    <div><label className="block text-sm font-bold text-slate-700 mb-2">Permissões de Pastas</label><div className={`border rounded-xl p-3 max-h-40 overflow-y-auto ${fieldErrors.folders ? 'border-red-300' : 'border-slate-300'}`}>{folders.length === 0 ? (<p className="text-sm text-slate-400 text-center py-2">Nenhuma pasta criada.</p>) : (folders.filter(f => f.parentId === null).map(f => (<div key={f.id} className="flex items-center gap-2 py-1.5"><input type="checkbox" id={`folder-${f.id}`} checked={userFormData.allowedFolderIds.includes(f.id)} onChange={() => handleToggleFolderPermission(f.id)} className="w-4 h-4 text-[#084CFF] rounded focus:ring-[#084CFF]" /><label htmlFor={`folder-${f.id}`} className="text-sm text-slate-700 cursor-pointer select-none flex items-center gap-2"><FolderIcon className="w-4 h-4 text-slate-400" />{f.name}</label></div>)))}</div>{fieldErrors.folders && <p className="text-red-500 text-xs mt-1">{fieldErrors.folders}</p>}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div><label className="block text-sm font-bold text-slate-700 mb-2">Permissão para Renomear</label><div className={`flex gap-2 ${fieldErrors.rename ? 'text-red-500' : ''}`}><button type="button" onClick={() => setUserFormData({...userFormData, canRename: true})} className={`flex-1 py-2 rounded-lg border text-sm font-bold transition-all ${userFormData.canRename === true ? 'bg-blue-50 border-[#084CFF] text-[#084CFF]' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Sim</button><button type="button" onClick={() => setUserFormData({...userFormData, canRename: false})} className={`flex-1 py-2 rounded-lg border text-sm font-bold transition-all ${userFormData.canRename === false ? 'bg-blue-50 border-[#084CFF] text-[#084CFF]' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Não</button></div>{fieldErrors.rename && <p className="text-red-500 text-xs mt-1">{fieldErrors.rename}</p>}</div>
                        <div><label className="block text-sm font-bold text-slate-700 mb-2">Permissão para Excluir</label><div className={`flex gap-2 ${fieldErrors.delete ? 'text-red-500' : ''}`}><button type="button" onClick={() => setUserFormData({...userFormData, canDelete: true})} className={`flex-1 py-2 rounded-lg border text-sm font-bold transition-all ${userFormData.canDelete === true ? 'bg-blue-50 border-[#084CFF] text-[#084CFF]' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Sim</button><button type="button" onClick={() => setUserFormData({...userFormData, canDelete: false})} className={`flex-1 py-2 rounded-lg border text-sm font-bold transition-all ${userFormData.canDelete === false ? 'bg-blue-50 border-[#084CFF] text-[#084CFF]' : 'border-slate-200 text-slate-500 hover:bg-slate-50'}`}>Não</button></div>{fieldErrors.delete && <p className="text-red-500 text-xs mt-1">{fieldErrors.delete}</p>}</div>
                    </div>
                    <div><label className="block text-sm font-bold text-slate-700 mb-2">Status do Usuário</label><select className="w-full px-4 py-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-[#084CFF] bg-white" value={userFormData.status} onChange={(e) => setUserFormData({...userFormData, status: e.target.value as any})}><option value="Ativo">Ativo</option><option value="Inativo">Inativo</option></select></div>
                    <div className="flex gap-3 pt-4 border-t border-slate-100"><button type="button" onClick={() => setIsUserModalOpen(false)} className="flex-1 p-3 border border-slate-300 rounded-xl text-slate-700 font-bold hover:bg-slate-50 transition-colors">Cancelar</button><button type="submit" className="flex-1 p-3 bg-[#084CFF] text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100">{editingInternalUser ? 'Salvar Alterações' : 'Criar Usuário'}</button></div>
                </form>
            </div>
        </div>
      )}

      {isCreateFolderModalOpen && (<div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"><div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6"><h3 className="text-lg font-bold mb-4 text-slate-800">Nova Pasta</h3><form onSubmit={handleSaveNewFolder}><input autoFocus type="text" className="w-full p-3 border border-slate-300 rounded-xl mb-2 outline-none focus:ring-2 focus:ring-[#084CFF]" placeholder="Nome da pasta" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} />{createError && <p className="text-red-500 text-sm mb-4 font-medium">{createError}</p>}<div className="flex gap-3 mt-4"><button type="button" onClick={() => setIsCreateFolderModalOpen(false)} className="flex-1 p-3 border border-slate-300 rounded-xl font-bold text-slate-700 hover:bg-slate-50 transition-colors">Cancelar</button><button type="submit" className="flex-1 p-3 bg-[#084CFF] text-white rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-100">Criar Pasta</button></div></form></div></div>)}
      {isRenameModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"><div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6"><h3 className="text-lg font-bold mb-4">Renomear Pasta</h3><form onSubmit={handleSaveRename}><input autoFocus type="text" className="w-full p-3 border rounded-xl mb-2" value={renameFolderName} onChange={(e) => setRenameFolderName(e.target.value)} />{renameError && <p className="text-red-500 text-sm mb-4">{renameError}</p>}<div className="flex gap-3"><button type="button" onClick={() => setIsRenameModalOpen(false)} className="flex-1 p-3 border rounded-xl">Cancelar</button><button type="submit" className="flex-1 p-3 bg-[#084CFF] text-white rounded-xl font-bold">Salvar</button></div></form></div></div>)}
      {isDeleteModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"><div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 text-center"><h3 className="text-xl font-bold mb-4">Excluir Pasta?</h3><p className="mb-6">Tem certeza que deseja excluir <b>{folderToDelete?.name}</b>?</p><div className="flex gap-4"><button onClick={() => setIsDeleteModalOpen(false)} className="flex-1 p-3 border rounded-xl">Cancelar</button><button onClick={handleConfirmDeleteFolder} className="flex-1 p-3 bg-red-600 text-white rounded-xl">Excluir</button></div></div></div>)}
      {isRenameFileModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"><div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6"><h3 className="text-lg font-bold mb-4">Renomear Arquivo</h3><form onSubmit={handleSaveRenameFile}><input autoFocus type="text" className="w-full p-3 border rounded-xl mb-2" value={renameFileName} onChange={(e) => setRenameFileName(e.target.value)} />{renameFileError && <p className="text-red-500 text-sm mb-4">{renameFileError}</p>}<div className="flex gap-3"><button type="button" onClick={() => setIsRenameFileModalOpen(false)} className="flex-1 p-3 border rounded-xl">Cancelar</button><button type="submit" className="flex-1 p-3 bg-[#084CFF] text-white rounded-xl font-bold">Salvar</button></div></form></div></div>)}
      {isDeleteFileModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in duration-200"><div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 text-center"><h3 className="text-xl font-bold mb-4">Excluir Arquivo?</h3><p className="mb-6">Tem certeza que deseja excluir <b>{fileToDelete?.name}</b>?</p><div className="flex gap-4"><button onClick={() => setIsDeleteFileModalOpen(false)} className="flex-1 p-3 border rounded-xl">Cancelar</button><button onClick={handleConfirmDeleteFile} className="flex-1 p-3 bg-red-600 text-white rounded-xl">Excluir</button></div></div></div>)}

    </div>
  );
};

export default ClientDashboard;