import React, { useState, useEffect, useMemo, FC, useCallback } from 'react';
import { createRoot } from 'react-dom/client';

// --- Data Interfaces ---
interface Stage {
    id: string;
    name: string;
}

interface Project {
    id: string;
    name: string;
    budget: number;
    stages: Stage[];
}

interface Expense {
    id: string;
    projectId: string;
    stageId: string;
    supplier: string;
    description: string; // Material/Serviço
    quantity: number;
    unitPrice: number;
    amount: number; // Total = quantity * unitPrice
    date: string;
    brand?: string;
}

// --- Helper Functions ---
const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

// --- Storage Hooks ---
function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T) => void] {
    const [storedValue, setStoredValue] = useState<T>(() => {
        try {
            const item = window.localStorage.getItem(key);
            return item ? JSON.parse(item) : initialValue;
        } catch (error) {
            console.error(error);
            return initialValue;
        }
    });

    const setValue = (value: T) => {
        try {
            const valueToStore = value instanceof Function ? value(storedValue) : value;
            setStoredValue(valueToStore);
            window.localStorage.setItem(key, JSON.stringify(valueToStore));
        } catch (error) {
            console.error(error);
        }
    };

    return [storedValue, setValue];
}


// --- Component: ProjectForm ---
interface ProjectFormProps {
    onClose: () => void;
    onSave: (project: Omit<Project, 'id'>) => void;
}

const ProjectForm: FC<ProjectFormProps> = ({ onClose, onSave }) => {
    const [name, setName] = useState('');
    const [budget, setBudget] = useState('');
    const [stages, setStages] = useState<{ tempId: number; name: string }[]>([{ tempId: 1, name: '' }]);

    const handleStageChange = (tempId: number, value: string) => {
        setStages(stages.map(s => s.tempId === tempId ? { ...s, name: value } : s));
    };

    const addStage = () => {
        setStages([...stages, { tempId: Date.now(), name: '' }]);
    };
    
    const removeStage = (tempId: number) => {
        setStages(stages.filter(s => s.tempId !== tempId));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name || !budget || stages.some(s => !s.name.trim())) {
            alert('Por favor, preencha todos os campos obrigatórios.');
            return;
        }
        onSave({
            name,
            budget: parseFloat(budget),
            stages: stages.map(s => ({ id: crypto.randomUUID(), name: s.name })),
        });
        onClose();
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h2>Nova Obra</h2>
                    <button onClick={onClose} className="close-btn" aria-label="Fechar">&times;</button>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="projectName">Nome da Obra</label>
                        <input id="projectName" type="text" value={name} onChange={e => setName(e.target.value)} required />
                    </div>
                    <div className="form-group">
                        <label htmlFor="projectBudget">Orçamento (Débito Inicial)</label>
                        <input id="projectBudget" type="number" value={budget} onChange={e => setBudget(e.target.value)} required min="0" step="0.01" />
                    </div>
                    <div className="form-group">
                        <label>Etapas da Obra</label>
                        {stages.map((stage, index) => (
                            <div key={stage.tempId} className="stage-input-group">
                                <input type="text" placeholder={`Etapa ${index + 1}`} value={stage.name} onChange={e => handleStageChange(stage.tempId, e.target.value)} required />
                                {stages.length > 1 && <button type="button" onClick={() => removeStage(stage.tempId)} className="btn btn-danger">&times;</button>}
                            </div>
                        ))}
                         <button type="button" onClick={addStage} className="btn btn-secondary">Adicionar Etapa</button>
                    </div>
                    <div className="modal-actions">
                        <button type="button" onClick={onClose} className="btn btn-secondary">Cancelar</button>
                        <button type="submit" className="btn btn-primary">Salvar Obra</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// --- Component: ExpenseForm ---
interface ExpenseFormProps {
    project: Project;
    onClose: () => void;
    onSave: (expense: Omit<Expense, 'id' | 'projectId'> | Expense) => void;
    initialData?: Expense | null;
}

const ExpenseForm: FC<ExpenseFormProps> = ({ project, onClose, onSave, initialData }) => {
    const [stageId, setStageId] = useState('');
    const [supplier, setSupplier] = useState('');
    const [description, setDescription] = useState('');
    const [quantity, setQuantity] = useState('1');
    const [unitPrice, setUnitPrice] = useState('');
    const [brand, setBrand] = useState('');
    const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

    const totalAmount = useMemo(() => {
        const q = parseFloat(quantity);
        const p = parseFloat(unitPrice);
        return isNaN(q) || isNaN(p) ? 0 : q * p;
    }, [quantity, unitPrice]);

    useEffect(() => {
        if (initialData) {
            setStageId(initialData.stageId);
            setSupplier(initialData.supplier);
            setDescription(initialData.description);
            setQuantity(String(initialData.quantity));
            setUnitPrice(String(initialData.unitPrice));
            setBrand(initialData.brand || '');
            setDate(initialData.date);
        } else {
             setStageId(project.stages[0]?.id || '');
        }
    }, [initialData, project.stages]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if(!stageId || !supplier || !description || !quantity || !unitPrice || !date || totalAmount <= 0) {
            alert('Por favor, preencha todos os campos obrigatórios com valores válidos.');
            return;
        }
        
        const expenseData = {
            stageId,
            supplier,
            description,
            quantity: parseFloat(quantity),
            unitPrice: parseFloat(unitPrice),
            amount: totalAmount,
            date,
            brand,
        };

        if (initialData) {
            onSave({ ...initialData, ...expenseData });
        } else {
            onSave(expenseData);
        }
        onClose();
    };

    return (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h2>{initialData ? 'Editar Lançamento' : 'Novo Lançamento de Despesa'}</h2>
                     <button onClick={onClose} className="close-btn" aria-label="Fechar">&times;</button>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Obra</label>
                        <input type="text" value={project.name} disabled />
                    </div>
                    <div className="form-group">
                        <label htmlFor="stage">Etapa</label>
                        <select id="stage" value={stageId} onChange={e => setStageId(e.target.value)} required>
                            <option value="" disabled>Selecione uma etapa</option>
                            {project.stages.map(stage => <option key={stage.id} value={stage.id}>{stage.name}</option>)}
                        </select>
                    </div>
                    <div className="form-group">
                        <label htmlFor="supplier">Fornecedor</label>
                        <input id="supplier" type="text" value={supplier} onChange={e => setSupplier(e.target.value)} required />
                    </div>
                    <div className="form-group">
                        <label htmlFor="description">Material / Serviço</label>
                        <input id="description" type="text" value={description} onChange={e => setDescription(e.target.value)} required />
                    </div>
                    <div className="form-group">
                        <label htmlFor="brand">Marca (Opcional)</label>
                        <input id="brand" type="text" value={brand} onChange={e => setBrand(e.target.value)} />
                    </div>
                    <div className="form-grid">
                        <div className="form-group">
                            <label htmlFor="quantity">Quantidade</label>
                            <input id="quantity" type="number" value={quantity} onChange={e => setQuantity(e.target.value)} required min="0" step="any" />
                        </div>
                        <div className="form-group">
                            <label htmlFor="unitPrice">Valor Unitário</label>
                            <input id="unitPrice" type="number" value={unitPrice} onChange={e => setUnitPrice(e.target.value)} required min="0.01" step="0.01" />
                        </div>
                    </div>
                     <div className="form-group">
                        <label htmlFor="amount">Valor Total (Crédito)</label>
                        <input id="amount" type="text" value={formatCurrency(totalAmount)} disabled />
                    </div>
                     <div className="form-group">
                        <label htmlFor="date">Data</label>
                        <input id="date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
                    </div>
                    <div className="modal-actions">
                        <button type="button" onClick={onClose} className="btn btn-secondary">Cancelar</button>
                        <button type="submit" className="btn btn-primary">Salvar Despesa</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// --- Component: Dashboard ---
interface DashboardProps {
    projects: Project[];
    expenses: Expense[];
    onSelectProject: (projectId: string) => void;
    onAddProject: () => void;
}
const Dashboard: FC<DashboardProps> = ({ projects, expenses, onSelectProject, onAddProject }) => {
    const totalBudget = useMemo(() => projects.reduce((sum, p) => sum + p.budget, 0), [projects]);
    const totalExpenses = useMemo(() => expenses.reduce((sum, e) => sum + e.amount, 0), [expenses]);
    
    return (
        <div>
            <div className="dashboard-grid">
                <div className="card summary-card">
                    <h3>Orçamento Total (Débito)</h3>
                    <p className="amount debit">{formatCurrency(totalBudget)}</p>
                </div>
                 <div className="card summary-card">
                    <h3>Despesas Totais (Crédito)</h3>
                    <p className="amount credit">{formatCurrency(totalExpenses)}</p>
                </div>
                 <div className="card summary-card">
                    <h3>Saldo Geral</h3>
                    <p className="amount balance">{formatCurrency(totalBudget - totalExpenses)}</p>
                </div>
            </div>

            <div className="section-header">
                <h2>Obras</h2>
                <button onClick={onAddProject} className="btn btn-primary">Adicionar Nova Obra</button>
            </div>

            {projects.length === 0 ? (
                <div className="empty-state">
                    <h3>Nenhuma obra cadastrada.</h3>
                    <p>Clique em "Adicionar Nova Obra" para começar.</p>
                </div>
            ) : (
                <div className="project-grid">
                {projects.map(project => {
                    const projectExpenses = expenses.filter(e => e.projectId === project.id);
                    const totalProjectExpenses = projectExpenses.reduce((sum, e) => sum + e.amount, 0);
                    const balance = project.budget - totalProjectExpenses;
                    return (
                        <div key={project.id} className="card project-card" onClick={() => onSelectProject(project.id)} role="button" tabIndex={0}>
                            <h3>{project.name}</h3>
                            <p><strong>Orçamento:</strong> {formatCurrency(project.budget)}</p>
                            <p><strong>Despesas:</strong> {formatCurrency(totalProjectExpenses)}</p>
                            <p><strong>Saldo:</strong> <span className={balance >= 0 ? 'debit' : 'credit'}>{formatCurrency(balance)}</span></p>
                        </div>
                    );
                })}
            </div>
            )}
        </div>
    );
}

// --- Component: ProjectDetail ---
interface ProjectDetailProps {
    project: Project;
    expenses: Expense[];
    onBack: () => void;
    onAddExpense: () => void;
    onEditExpense: (expense: Expense) => void;
    onDeleteExpense: (expenseId: string) => void;
}
const ProjectDetail: FC<ProjectDetailProps> = ({ project, expenses, onBack, onAddExpense, onEditExpense, onDeleteExpense }) => {
    const [filterStage, setFilterStage] = useState('');
    const [filterSupplier, setFilterSupplier] = useState('');
    const [filterMaterial, setFilterMaterial] = useState('');

    const projectExpenses = useMemo(() => expenses.filter(e => e.projectId === project.id), [expenses, project.id]);

    const filteredExpenses = useMemo(() => {
        return projectExpenses.filter(expense => {
            return (filterStage ? expense.stageId === filterStage : true) &&
                   (filterSupplier ? expense.supplier.toLowerCase().includes(filterSupplier.toLowerCase()) : true) &&
                   (filterMaterial ? expense.description.toLowerCase().includes(filterMaterial.toLowerCase()) : true);
        }).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [projectExpenses, filterStage, filterSupplier, filterMaterial]);
    
    const totalProjectExpenses = projectExpenses.reduce((sum, e) => sum + e.amount, 0);
    const balance = project.budget - totalProjectExpenses;

    const getStageName = useCallback((stageId: string) => {
        return project.stages.find(s => s.id === stageId)?.name || 'N/A';
    }, [project.stages]);

    return (
        <div>
            <button onClick={onBack} className="btn btn-secondary" style={{ marginBottom: '1.5rem' }}>&larr; Voltar ao Dashboard</button>
            <h2>{project.name}</h2>
            
            <div className="project-grid" style={{ margin: '1.5rem 0' }}>
                 <div className="card summary-card">
                    <h3>Orçamento (Débito)</h3>
                    <p className="amount debit">{formatCurrency(project.budget)}</p>
                </div>
                 <div className="card summary-card">
                    <h3>Despesas (Crédito)</h3>
                    <p className="amount credit">{formatCurrency(totalProjectExpenses)}</p>
                </div>
                 <div className="card summary-card">
                    <h3>Saldo Atual</h3>
                    <p className="amount balance">{formatCurrency(balance)}</p>
                </div>
            </div>

            <div className="section-header">
                <h3>Lançamentos</h3>
                <button onClick={onAddExpense} className="btn btn-primary">Adicionar Despesa</button>
            </div>
            
            <div className="filter-controls">
                <div className="form-group">
                    <label htmlFor="filterStage">Filtrar por Etapa</label>
                    <select id="filterStage" value={filterStage} onChange={e => setFilterStage(e.target.value)}>
                        <option value="">Todas as Etapas</option>
                        {project.stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                </div>
                 <div className="form-group">
                    <label htmlFor="filterSupplier">Filtrar por Fornecedor</label>
                    <input id="filterSupplier" type="text" placeholder="Nome do fornecedor..." value={filterSupplier} onChange={e => setFilterSupplier(e.target.value)} />
                </div>
                 <div className="form-group">
                    <label htmlFor="filterMaterial">Filtrar por Material/Serviço</label>
                    <input id="filterMaterial" type="text" placeholder="Descrição..." value={filterMaterial} onChange={e => setFilterMaterial(e.target.value)} />
                </div>
            </div>

            {filteredExpenses.length === 0 ? (
                <div className="empty-state">
                    <h3>Nenhum lançamento encontrado.</h3>
                    <p>Adicione uma despesa ou ajuste seus filtros.</p>
                </div>
            ) : (
                <div style={{overflowX: 'auto'}}>
                    <table className="expense-table">
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Etapa</th>
                                <th>Material/Serviço</th>
                                <th>Fornecedor</th>
                                <th>Valor</th>
                                <th>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredExpenses.map(e => (
                                <tr key={e.id}>
                                    <td>{new Date(e.date).toLocaleDateString('pt-BR', {timeZone: 'UTC'})}</td>
                                    <td>{getStageName(e.stageId)}</td>
                                    <td>{e.description}</td>
                                    <td>{e.supplier}</td>
                                    <td>{formatCurrency(e.amount)}</td>
                                    <td>
                                        <button onClick={() => onEditExpense(e)} className="btn-icon btn-edit" title="Editar">Editar</button>
                                        <button onClick={() => onDeleteExpense(e.id)} className="btn-icon btn-delete" title="Deletar">Deletar</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};


// --- Main App Component ---
const App = () => {
    const [projects, setProjects] = useLocalStorage<Project[]>('construtora_projects', []);
    const [expenses, setExpenses] = useLocalStorage<Expense[]>('construtora_expenses', []);

    const [view, setView] = useState<'dashboard' | 'projectDetail'>('dashboard');
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    
    const [isProjectModalOpen, setProjectModalOpen] = useState(false);
    const [isExpenseModalOpen, setExpenseModalOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

    const handleSaveProject = (projectData: Omit<Project, 'id'>) => {
        const newProject: Project = {
            id: crypto.randomUUID(),
            ...projectData
        };
        setProjects([...projects, newProject]);
    };
    
    const handleSaveExpense = (expenseData: Omit<Expense, 'id' | 'projectId'> | Expense) => {
        if ('id' in expenseData) { // Editing existing expense
             setExpenses(expenses.map(exp => exp.id === expenseData.id ? expenseData : exp));
        } else { // Adding new expense
            if(!selectedProjectId) return;
            const newExpense: Expense = {
                id: crypto.randomUUID(),
                projectId: selectedProjectId,
                ...expenseData
            };
            setExpenses([...expenses, newExpense]);
        }
        setEditingExpense(null);
    };

    const handleOpenEditExpense = (expense: Expense) => {
        setEditingExpense(expense);
        setExpenseModalOpen(true);
    };

    const handleDeleteExpense = (expenseId: string) => {
        if(window.confirm('Tem certeza que deseja excluir este lançamento? Esta ação não pode ser desfeita.')) {
            setExpenses(expenses.filter(exp => exp.id !== expenseId));
        }
    };

    const handleCloseExpenseModal = () => {
        setExpenseModalOpen(false);
        setEditingExpense(null);
    };

    const selectedProject = useMemo(() => {
        return projects.find(p => p.id === selectedProjectId);
    }, [projects, selectedProjectId]);
    
    const selectProject = (projectId: string) => {
        setSelectedProjectId(projectId);
        setView('projectDetail');
    };
    
    const backToDashboard = () => {
        setSelectedProjectId(null);
        setView('dashboard');
    };

    return (
        <>
            <header>
                <h1>Contabilidade de Obras</h1>
            </header>
            <main className="container">
                {view === 'dashboard' && (
                    <Dashboard 
                        projects={projects} 
                        expenses={expenses}
                        onSelectProject={selectProject}
                        onAddProject={() => setProjectModalOpen(true)}
                    />
                )}
                {view === 'projectDetail' && selectedProject && (
                    <ProjectDetail
                        project={selectedProject}
                        expenses={expenses}
                        onBack={backToDashboard}
                        onAddExpense={() => setExpenseModalOpen(true)}
                        onEditExpense={handleOpenEditExpense}
                        onDeleteExpense={handleDeleteExpense}
                     />
                )}
            </main>

            {isProjectModalOpen && (
                <ProjectForm 
                    onClose={() => setProjectModalOpen(false)} 
                    onSave={handleSaveProject} 
                />
            )}
            {isExpenseModalOpen && selectedProject && (
                <ExpenseForm 
                    project={selectedProject}
                    onClose={handleCloseExpenseModal}
                    onSave={handleSaveExpense}
                    initialData={editingExpense}
                />
            )}
        </>
    );
};

const container = document.getElementById('root');
if (container) {
    const root = createRoot(container);
    root.render(<App />);
}