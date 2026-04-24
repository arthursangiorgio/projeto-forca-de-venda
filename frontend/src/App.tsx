import { startTransition, useEffect, useState } from 'react';
import { deleteJson, fetchJson, postJson, putJson } from './services/api';

type Sale = {
  id: number;
  customerId: number | null;
  customerName: string | null;
  customerDocument: string | null;
  createdAt: string | null;
  createdTime: string | null;
  status: string | null;
  totalItems: number;
  totalAmount: number;
  subtotalAmount: number;
  discountAmount: number;
  increaseAmount: number;
  changeAmount: number;
};

type SaleItem = {
  id: number;
  saleId: number;
  productId: number | null;
  productDescription: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};

type Customer = {
  id: number;
  name: string;
  document: string | null;
  phone: string | null;
};

type Vendor = {
  id: number;
  code: number | null;
  name: string;
  active: string | null;
};

type PaymentMethod = {
  id: number;
  code: number | null;
  description: string;
  active: string | null;
};

type SalePaymentSummary = {
  paidAmount: number;
  changeAmount: number;
  pendingAmount: number;
  discountAmount: number;
};

type SalePaymentEntry = {
  id: number;
  paymentMethodId: number | null;
  paymentMethodDescription: string | null;
  amount: number;
  createdAt: string | null;
};

type SaleDetails = {
  header: Sale | null;
  items: SaleItem[];
  paymentSummary: SalePaymentSummary;
  paymentEntries: SalePaymentEntry[];
};

type Product = {
  id: number;
  code: number | null;
  description: string;
  barcode: string | null;
  reference: string | null;
  unitPrice: number;
  stock: number;
};

type DraftItem = {
  id: string;
  productId: number | '';
  quantity: string;
  unitPrice: string;
};

type DraftPayment = {
  id: string;
  paymentMethodId: number | '';
  amount: string;
  discount: string;
  installments: string;
};

type Section = 'dados' | 'lancamentos';

type VisibleOperationItem = {
  key: string;
  index: number;
  productDescription: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  itemId?: number;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  }).format(Number(value || 0));
}

function createDraftItem(): DraftItem {
  return {
    id: crypto.randomUUID(),
    productId: '',
    quantity: '1',
    unitPrice: ''
  };
}

function createDraftPayment(): DraftPayment {
  return {
    id: crypto.randomUUID(),
    paymentMethodId: '',
    amount: '',
    discount: '0',
    installments: '0'
  };
}

function normalizeStatus(status: string | null) {
  if (status === 'E') return 'Encerrada';
  if (status === 'P') return 'Pendente';
  return 'Nao informado';
}

export default function App() {
  const [activeSection, setActiveSection] = useState<Section>('lancamentos');
  const [sales, setSales] = useState<Sale[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [selectedSaleId, setSelectedSaleId] = useState<number | null>(null);
  const [saleDetails, setSaleDetails] = useState<SaleDetails | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [productInput, setProductInput] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerInput, setCustomerInput] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | ''>('');
  const [draftVendorId, setDraftVendorId] = useState('');
  const [draftCompanyId, setDraftCompanyId] = useState('');
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [draftPayments, setDraftPayments] = useState<DraftPayment[]>([createDraftPayment()]);
  const [selectedAddProductId, setSelectedAddProductId] = useState<number | ''>('');
  const [selectedAddQuantity, setSelectedAddQuantity] = useState('1,000');
  const [selectedAddUnitPrice, setSelectedAddUnitPrice] = useState('');
  const [saleStatusFilter, setSaleStatusFilter] = useState('');
  const [saleCustomerFilter, setSaleCustomerFilter] = useState('');
  const [saleDateFromFilter, setSaleDateFromFilter] = useState('');
  const [saleDateToFilter, setSaleDateToFilter] = useState('');
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editingItemQuantity, setEditingItemQuantity] = useState('');
  const [editingItemUnitPrice, setEditingItemUnitPrice] = useState('');
  const [submittingSale, setSubmittingSale] = useState(false);
  const [closingSale, setClosingSale] = useState(false);
  const [addingItem, setAddingItem] = useState(false);
  const [updatingItem, setUpdatingItem] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshSales(selectSaleId?: number) {
    const params = new URLSearchParams();
    if (saleStatusFilter) params.set('status', saleStatusFilter);
    if (saleCustomerFilter.trim()) params.set('customer', saleCustomerFilter.trim());
    if (saleDateFromFilter) params.set('dateFrom', saleDateFromFilter);
    if (saleDateToFilter) params.set('dateTo', saleDateToFilter);

    const query = params.toString();
    const salesResponse = await fetchJson<{ items: Sale[] }>(`/sales${query ? `?${query}` : ''}`);
    setSales(salesResponse.items);

    const nextSaleId = selectSaleId ?? null;
    startTransition(() => {
      setSelectedSaleId(nextSaleId);
    });
  }

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [salesResponse, customersResponse, vendorsResponse, methodsResponse, productsResponse] = await Promise.all([
          fetchJson<{ items: Sale[] }>('/sales'),
          fetchJson<{ items: Customer[] }>('/customers'),
          fetchJson<{ items: Vendor[] }>('/vendors'),
          fetchJson<{ items: PaymentMethod[] }>('/payment-methods'),
          fetchJson<{ items: Product[] }>('/products')
        ]);

        setSales(salesResponse.items);
        setCustomers(customersResponse.items);
        setVendors(vendorsResponse.items);
        setMethods(methodsResponse.items);
        setProducts(productsResponse.items);

        const activeMethodId =
          methodsResponse.items.find((method) => method.active === 'S')?.id ??
          methodsResponse.items[0]?.id ??
          '';

        setDraftPayments([
          {
            ...createDraftPayment(),
            paymentMethodId: activeMethodId
          }
        ]);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar os dados.');
      } finally {
        setLoading(false);
      }
    }

    void loadDashboard();
  }, []);

  useEffect(() => {
    void refreshSales(selectedSaleId ?? undefined);
  }, [saleStatusFilter, saleCustomerFilter, saleDateFromFilter, saleDateToFilter]);

  useEffect(() => {
    if (!selectedSaleId) {
      setSaleDetails(null);
      return;
    }

    async function loadDetails() {
      setDetailLoading(true);

      try {
        const details = await fetchJson<SaleDetails>(`/sales/${selectedSaleId}`);
        setSaleDetails(details);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar a venda.');
      } finally {
        setDetailLoading(false);
      }
    }

    void loadDetails();
  }, [selectedSaleId]);

  useEffect(() => {
    async function loadProducts() {
      try {
        const query = productSearch.trim();
        const details = await fetchJson<{ items: Product[] }>(
          query ? `/products?search=${encodeURIComponent(query)}` : '/products'
        );
        setProducts(details.items);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar os produtos.');
      }
    }

    void loadProducts();
  }, [productSearch]);

  useEffect(() => {
    const normalizedInput = productInput.trim().toLowerCase();
    if (!normalizedInput) {
      setSelectedAddProductId('');
      setSelectedAddUnitPrice('');
      return;
    }

    const matchedProduct = products.find((product) => product.description.trim().toLowerCase() === normalizedInput);
    if (matchedProduct) {
      setSelectedAddProductId(matchedProduct.id);
      setSelectedAddUnitPrice(formatInputCurrency(matchedProduct.unitPrice));
    }
  }, [productInput, products]);

  useEffect(() => {
    async function loadCustomers() {
      try {
        const query = customerSearch.trim();
        const details = await fetchJson<{ items: Customer[] }>(
          query ? `/customers?search=${encodeURIComponent(query)}` : '/customers'
        );
        setCustomers(details.items);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Erro ao carregar os clientes.');
      }
    }

    void loadCustomers();
  }, [customerSearch]);

  useEffect(() => {
    const normalizedInput = customerInput.trim().toLowerCase();
    if (!normalizedInput) {
      setSelectedCustomerId('');
      return;
    }

    const matchedCustomer = customers.find((customer) => customer.name.trim().toLowerCase() === normalizedInput);
    if (matchedCustomer) {
      setSelectedCustomerId(matchedCustomer.id);
    }
  }, [customerInput, customers]);

  useEffect(() => {
    const product = products.find((current) => current.id === selectedAddProductId);

    if (!product) {
      return;
    }

    if (!selectedAddUnitPrice) {
      setSelectedAddUnitPrice(formatInputCurrency(product.unitPrice));
    }
  }, [selectedAddProductId, products, selectedAddUnitPrice]);

  function updateDraftItem(id: string, field: keyof DraftItem, value: string | number) {
    setDraftItems((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  function updateDraftPayment(id: string, field: keyof DraftPayment, value: string | number) {
    setDraftPayments((current) =>
      current.map((payment) => (payment.id === id ? { ...payment, [field]: value } : payment))
    );
  }

  function parseDecimal(value: string) {
    const input = value.trim();
    if (!input) return 0;

    const hasComma = input.includes(',');
    const hasDot = input.includes('.');
    let normalized = input;

    if (hasComma && hasDot) {
      normalized = input.replace(/\./g, '').replace(',', '.');
    } else if (hasComma) {
      normalized = input.replace(',', '.');
    }

    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function formatInputCurrency(value: number | string) {
    const numericValue = typeof value === 'number' ? value : parseDecimal(String(value));
    return numericValue.toFixed(2).replace('.', ',');
  }

  function resetDraftForm() {
    setProductInput('');
    setCustomerSearch('');
    setCustomerInput('');
    setSelectedCustomerId('');
    setDraftVendorId('');
    setDraftCompanyId('');
    setDraftItems([]);
    setSelectedAddProductId('');
    setSelectedAddQuantity('1,000');
    setSelectedAddUnitPrice('');
    setSelectedSaleId(null);
    setSaleDetails(null);
  }

  function handleAddDraftItem() {
    if (!selectedAddProductId || parseDecimal(selectedAddQuantity) <= 0) {
      setError('Selecione um produto e uma quantidade valida para adicionar o item.');
      return;
    }

    const selectedProduct = products.find((product) => product.id === selectedAddProductId);
    if (!selectedProduct) {
      setError('Produto nao encontrado para o lancamento.');
      return;
    }

    const quantity = parseDecimal(selectedAddQuantity);
    const unitPrice = selectedAddUnitPrice
      ? parseDecimal(selectedAddUnitPrice)
      : Number(selectedProduct.unitPrice);

    setDraftItems((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        productId: selectedProduct.id,
        quantity: String(quantity),
        unitPrice: unitPrice ? String(unitPrice) : ''
      }
    ]);

    setError(null);
    setProductInput('');
    setSelectedAddProductId('');
    setSelectedAddQuantity('1,000');
    setSelectedAddUnitPrice('');
  }

  function handleRemoveDraftItem(id: string) {
    setDraftItems((current) => current.filter((item) => item.id !== id));
  }

  async function handleCreateSale() {
    if (!selectedCustomerId) {
      setError('Selecione um cliente para criar a pre-venda.');
      return;
    }

    if (!draftVendorId) {
      setError('Selecione um vendedor para criar a pre-venda.');
      return;
    }

    const normalizedItems = draftItems
      .filter((item) => item.productId && parseDecimal(item.quantity) > 0)
      .map((item) => ({
        productId: Number(item.productId),
        quantity: parseDecimal(item.quantity),
        ...(item.unitPrice ? { unitPrice: parseDecimal(item.unitPrice) } : {})
      }));

    if (normalizedItems.length === 0) {
      setError('Informe pelo menos um item valido para criar a pre-venda.');
      return;
    }

    setSubmittingSale(true);
    setError(null);

    try {
      const createdSale = await postJson<SaleDetails>('/sales', {
        customerId: selectedCustomerId,
        vendorId: Number(draftVendorId),
        companyId: Number(draftCompanyId || 1),
        items: normalizedItems
      });

      await refreshSales();
      resetDraftForm();
      setActiveSection('lancamentos');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Erro ao criar a pre-venda.');
    } finally {
      setSubmittingSale(false);
    }
  }

  async function handleCloseSale() {
    if (!selectedSaleId || !saleDetails?.header) {
      setError('Selecione uma venda para fazer o fechamento.');
      return;
    }

    const normalizedPayments = draftPayments
      .filter((payment) => payment.paymentMethodId && Number(payment.amount) > 0)
      .map((payment) => ({
        paymentMethodId: Number(payment.paymentMethodId),
        amount: Number(payment.amount),
        discount: Number(payment.discount || 0),
        installments: Number(payment.installments || 0)
      }));

    if (normalizedPayments.length === 0) {
      setError('Informe pelo menos um pagamento valido para fechar a venda.');
      return;
    }

    setClosingSale(true);
    setError(null);

    try {
      const closedSale = await postJson<SaleDetails>(`/sales/${selectedSaleId}/close`, {
        status: 'E',
        payments: normalizedPayments
      });

      setSaleDetails(closedSale);
      await refreshSales(selectedSaleId);
    } catch (closeError) {
      setError(closeError instanceof Error ? closeError.message : 'Erro ao fechar a venda.');
    } finally {
      setClosingSale(false);
    }
  }

  async function handleAddItemToSale() {
    if (!selectedSaleId || !selectedAddProductId || parseDecimal(selectedAddQuantity) <= 0) {
      setError('Selecione uma venda, um produto e uma quantidade valida para adicionar o item.');
      return;
    }

    setAddingItem(true);
    setError(null);

    try {
      const updatedSale = await postJson<SaleDetails>(`/sales/${selectedSaleId}/items`, {
        productId: selectedAddProductId,
        quantity: parseDecimal(selectedAddQuantity),
        ...(selectedAddUnitPrice ? { unitPrice: parseDecimal(selectedAddUnitPrice) } : {})
      });

      setSaleDetails(updatedSale);
      setProductInput('');
      setSelectedAddQuantity('1,000');
      setSelectedAddUnitPrice('');
      await refreshSales(selectedSaleId);
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : 'Erro ao adicionar item.');
    } finally {
      setAddingItem(false);
    }
  }

  async function handleCancelItem(itemId: number) {
    if (!selectedSaleId) {
      return;
    }

    setError(null);

    try {
      const updatedSale = await deleteJson<SaleDetails>(`/sales/${selectedSaleId}/items/${itemId}`);
      setSaleDetails(updatedSale);
      await refreshSales(selectedSaleId);
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : 'Erro ao cancelar item.');
    }
  }

  async function handleUpdateItem(itemId: number) {
    if (!selectedSaleId || Number(editingItemQuantity) <= 0 || Number(editingItemUnitPrice) <= 0) {
      setError('Informe quantidade e preco validos para atualizar o item.');
      return;
    }

    setUpdatingItem(true);
    setError(null);

    try {
      const updatedSale = await putJson<SaleDetails>(`/sales/${selectedSaleId}/items/${itemId}`, {
        quantity: Number(editingItemQuantity),
        unitPrice: Number(editingItemUnitPrice)
      });

      setSaleDetails(updatedSale);
      setEditingItemId(null);
      await refreshSales(selectedSaleId);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Erro ao atualizar item.');
    } finally {
      setUpdatingItem(false);
    }
  }

  const selectedProduct =
    products.find((product) => product.id === selectedAddProductId) ?? null;
  const draftOperationItems: VisibleOperationItem[] = draftItems.map((item, index) => {
    const product = products.find((current) => current.id === item.productId) ?? null;
    const quantity = parseDecimal(item.quantity);
    const unitPrice = item.unitPrice ? parseDecimal(item.unitPrice) : Number(product?.unitPrice ?? 0);
    const totalPrice = quantity * unitPrice;

    return {
      key: item.id,
      index: index + 1,
      productDescription: product?.description ?? `Produto ${item.productId}`,
      quantity,
      unitPrice,
      totalPrice,
      itemId: undefined
    };
  });
  const draftSubtotal = draftOperationItems.reduce((sum, item) => sum + item.totalPrice, 0);
  const hasSelectedSale = Boolean(selectedSaleId && saleDetails?.header);
  const visibleItems: VisibleOperationItem[] = hasSelectedSale
    ? saleDetails?.items.map((item) => ({
        key: String(item.id),
        index: item.id,
        productDescription: item.productDescription ?? `Produto ${item.productId ?? '-'}`,
        quantity: Number(item.quantity),
        unitPrice: Number(item.unitPrice),
        totalPrice: Number(item.totalPrice),
        itemId: item.id
      })) ?? []
    : draftOperationItems;

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <span className="brand-tag">Forca de Venda</span>
          <strong>Operacao de pre-venda</strong>
          <p>Separado entre consulta de dados e lancamento operacional.</p>
        </div>

        <nav className="menu-stack">
          <button
            className={`menu-button ${activeSection === 'lancamentos' ? 'active' : ''}`}
            type="button"
            onClick={() => setActiveSection('lancamentos')}
          >
            Lancamentos
          </button>
          <button
            className={`menu-button ${activeSection === 'dados' ? 'active' : ''}`}
            type="button"
            onClick={() => setActiveSection('dados')}
          >
            Dados
          </button>
        </nav>

        <div className="sidebar-summary">
          <div className="mini-stat">
            <span>Vendas abertas</span>
            <strong>{sales.length}</strong>
          </div>
          <div className="mini-stat">
            <span>Clientes</span>
            <strong>{customers.length}</strong>
          </div>
          <div className="mini-stat">
            <span>Produtos</span>
            <strong>{products.length}</strong>
          </div>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div>
            <span className="eyebrow">Painel comercial</span>
            <h1>{activeSection === 'lancamentos' ? 'Tela de lancamento' : 'Dados de apoio'}</h1>
            <p>
              {activeSection === 'lancamentos'
                ? 'Fluxo mais direto para abrir pre-venda, selecionar cliente e lancar itens.'
                : 'Consulta separada para clientes, produtos, formas de pagamento e fila de vendas.'}
            </p>
          </div>
          <div className="connection-card">
            <span>Servidor</span>
            <strong>localhost:3333</strong>
            <small>Banco sincdata conectado</small>
          </div>
        </header>

        {loading && <p className="feedback">Carregando operacao...</p>}
        {error && <p className="feedback error">{error}</p>}

        {!loading && !error && activeSection === 'dados' && (
          <section className="data-screen">
            <div className="data-grid">
              <article className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Fila de pre-venda</h2>
                    <p>Consulta e filtros separados da tela de lancamento.</p>
                  </div>
                </div>

                <div className="filters-grid">
                  <select value={saleStatusFilter} onChange={(event) => setSaleStatusFilter(event.target.value)}>
                    <option value="">Todos os status</option>
                    <option value="P">Pendente</option>
                    <option value="E">Encerrada</option>
                  </select>
                  <input
                    value={saleCustomerFilter}
                    onChange={(event) => setSaleCustomerFilter(event.target.value)}
                    placeholder="Filtrar por cliente"
                  />
                  <input type="date" value={saleDateFromFilter} onChange={(event) => setSaleDateFromFilter(event.target.value)} />
                  <input type="date" value={saleDateToFilter} onChange={(event) => setSaleDateToFilter(event.target.value)} />
                </div>

                <div className="list compact-scroll">
                  {sales.map((sale) => (
                    <button
                      key={sale.id}
                      className={`list-card selectable ${selectedSaleId === sale.id ? 'active' : ''}`}
                      type="button"
                      onClick={() => {
                        setSelectedSaleId(sale.id);
                        setActiveSection('lancamentos');
                      }}
                    >
                      <strong>Venda #{sale.id}</strong>
                      <span>Cliente: {sale.customerName ?? 'Nao informado'}</span>
                      <span>Status: {normalizeStatus(sale.status)}</span>
                      <span>Total: {formatCurrency(sale.totalAmount)}</span>
                    </button>
                  ))}
                </div>
              </article>

              <article className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Clientes</h2>
                    <p>Base de clientes para selecao no lancamento.</p>
                  </div>
                </div>
                <div className="list compact-scroll">
                  {customers.slice(0, 20).map((customer) => (
                    <div key={customer.id} className="list-card">
                      <strong>{customer.name}</strong>
                      <span>Documento: {customer.document ?? 'Nao informado'}</span>
                      <span>Telefone: {customer.phone ?? 'Nao informado'}</span>
                    </div>
                  ))}
                </div>
              </article>

              <article className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Produtos</h2>
                    <p>Pesquisa e consulta separada do lancamento.</p>
                  </div>
                </div>
                <input
                  className="search-input"
                  value={productSearch}
                  onChange={(event) => setProductSearch(event.target.value)}
                  placeholder="Buscar por descricao, codigo de barras ou referencia"
                />
                <div className="list compact-scroll">
                  {products.slice(0, 20).map((product) => (
                    <div key={product.id} className="list-card">
                      <strong>{product.description}</strong>
                      <span>Codigo: {product.code ?? product.id}</span>
                      <span>Preco: {formatCurrency(product.unitPrice)}</span>
                      <span>Estoque: {Number(product.stock)}</span>
                    </div>
                  ))}
                </div>
              </article>

              <article className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Formas de pagamento</h2>
                    <p>Consulta das formas disponiveis.</p>
                  </div>
                </div>
                <div className="chip-grid">
                  {methods.map((method) => (
                    <span key={method.id} className="chip">
                      {method.description} {method.active === 'S' ? '' : '(inativo)'}
                    </span>
                  ))}
                </div>
              </article>
            </div>
          </section>
        )}

        {!loading && !error && activeSection === 'lancamentos' && (
          <section className="launch-screen">
            <div className="launch-grid">
              <article className="panel operation-panel">
                  <div className="operation-top">
                    <div className="operation-fields">
                      <div className="field-group field-customer">
                          <label>Nome do cliente</label>
                          <input
                            className="search-input customer-search-input"
                            list="customers-list"
                            value={customerInput}
                            onChange={(event) => {
                              setCustomerInput(event.target.value);
                              setCustomerSearch(event.target.value);
                            }}
                            placeholder="Digite o nome do cliente"
                          />
                          <datalist id="customers-list">
                            {customers.map((customer) => (
                              <option key={customer.id} value={customer.name} />
                            ))}
                          </datalist>
                        </div>
                      <div className="field-group field-vendor">
                        <label>Codigo / Vendedor</label>
                        <select value={draftVendorId} onChange={(event) => setDraftVendorId(event.target.value)}>
                          <option value="">Selecione o vendedor</option>
                          {vendors.map((vendor) => (
                            <option key={vendor.id} value={vendor.id}>
                              {(vendor.code ?? vendor.id).toString()} - {vendor.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                  <div className="operation-summary">
                    <h3>Resumo da operacao</h3>
                    <div className="summary-line">
                      <span>Sub-total</span>
                      <strong>{formatCurrency(hasSelectedSale ? saleDetails?.header?.subtotalAmount ?? 0 : draftSubtotal)}</strong>
                    </div>
                    <div className="summary-line">
                      <span>Valor total</span>
                      <strong>{formatCurrency(hasSelectedSale ? saleDetails?.header?.totalAmount ?? 0 : draftSubtotal)}</strong>
                    </div>
                    <div className="summary-line">
                      <span>Itens</span>
                      <strong>{hasSelectedSale ? saleDetails?.header?.totalItems ?? 0 : draftOperationItems.length}</strong>
                    </div>
                  </div>
                </div>

                <div className="operation-strip" />

                <div className="entry-panel">
                  <div className="entry-header">
                    <h3>Digite os produtos</h3>
                    {hasSelectedSale ? <span>Venda ativa #{selectedSaleId}</span> : <span>Tela limpa para novo lancamento</span>}
                  </div>

                  <div className="entry-grid">
                      <div className="entry-field entry-product">
                        <label>Codigo / produto</label>
                        <input
                          list="products-list"
                          value={productInput}
                          onChange={(event) => {
                            setProductInput(event.target.value);
                            setProductSearch(event.target.value);
                          }}
                          placeholder="Digite o nome do produto"
                        />
                        <datalist id="products-list">
                          {products.map((product) => (
                            <option key={product.id} value={product.description} />
                          ))}
                        </datalist>
                      </div>

                    <div className="entry-field">
                      <label>Quantidade</label>
                      <input
                        value={selectedAddQuantity}
                        onChange={(event) => setSelectedAddQuantity(event.target.value)}
                        placeholder="1"
                      />
                    </div>

                    <div className="entry-field">
                      <label>Valor unitario</label>
                      <input
                        value={selectedAddUnitPrice}
                        onChange={(event) => setSelectedAddUnitPrice(event.target.value)}
                        placeholder="Preco opcional"
                      />
                    </div>

                    <div className="entry-field entry-readonly">
                      <label>Valor total</label>
                        <strong>
                          {formatCurrency(
                            parseDecimal(selectedAddQuantity || '0') *
                              parseDecimal(selectedAddUnitPrice || String(selectedProduct?.unitPrice ?? 0))
                          )}
                        </strong>
                      </div>
                  </div>

                  <button
                    className="secondary-button large-button"
                    type="button"
                    onClick={() => {
                      if (hasSelectedSale) {
                        void handleAddItemToSale();
                        return;
                      }

                      handleAddDraftItem();
                    }}
                    disabled={addingItem}
                  >
                    {addingItem ? 'Adicionando...' : 'Adicionar item'}
                  </button>
                </div>

                <div className="items-panel">
                  <div className="entry-header">
                    <h3>Produtos lancados</h3>
                    <span>{detailLoading ? 'Atualizando...' : `${visibleItems.length} item(ns)`}</span>
                  </div>

                  <div className="legacy-table">
                    <div className="legacy-head">
                      <span>Item</span>
                      <span>Descricao</span>
                      <span>Qtde</span>
                      <span>Vlr. Unit.</span>
                      <span>Vlr. Total</span>
                      <span>Acao</span>
                    </div>

                    {visibleItems.map((item) => (
                      <div key={item.key} className="legacy-row">
                        <span>{item.index}</span>
                        <span>{item.productDescription}</span>
                        <span>
                          {hasSelectedSale && editingItemId === item.itemId ? (
                            <input
                              className="table-input"
                              value={editingItemQuantity}
                              onChange={(event) => setEditingItemQuantity(event.target.value)}
                            />
                          ) : (
                            item.quantity
                          )}
                        </span>
                        <span>
                          {hasSelectedSale && editingItemId === item.itemId ? (
                            <input
                              className="table-input"
                              value={editingItemUnitPrice}
                              onChange={(event) => setEditingItemUnitPrice(event.target.value)}
                            />
                          ) : (
                            formatCurrency(item.unitPrice)
                          )}
                        </span>
                        <span>{formatCurrency(item.totalPrice)}</span>
                        <div className="inline-actions">
                          {hasSelectedSale && editingItemId === item.itemId ? (
                            <>
                              <button
                                className="secondary-button small-button"
                                type="button"
                                onClick={() => void handleUpdateItem(item.itemId!)}
                                disabled={updatingItem}
                              >
                                {updatingItem ? 'Salvando' : 'Salvar'}
                              </button>
                              <button className="ghost-button small-button" type="button" onClick={() => setEditingItemId(null)}>
                                Fechar
                              </button>
                            </>
                          ) : (
                            <>
                              {hasSelectedSale ? (
                                <>
                                  <button
                                    className="secondary-button small-button"
                                    type="button"
                                    onClick={() => {
                                      setEditingItemId(item.itemId!);
                                      setEditingItemQuantity(String(Number(item.quantity)));
                                      setEditingItemUnitPrice(String(Number(item.unitPrice)));
                                    }}
                                  >
                                    Editar
                                  </button>
                                  <button
                                    className="ghost-button small-button"
                                    type="button"
                                    onClick={() => void handleCancelItem(item.itemId!)}
                                  >
                                    Cancelar
                                  </button>
                                </>
                              ) : (
                                <button
                                  className="ghost-button small-button"
                                  type="button"
                                  onClick={() => handleRemoveDraftItem(item.key)}
                                >
                                  Remover
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    ))}

                    {visibleItems.length === 0 && (
                      <div className="empty-state legacy-empty">Sem dados para mostrar.</div>
                    )}
                  </div>
                </div>

                <div className="sale-actions-bar">
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => void handleCreateSale()}
                    disabled={submittingSale}
                  >
                    {submittingSale ? 'Gravando...' : 'Gravar pre-venda'}
                  </button>

                  <button className="ghost-button" type="button" onClick={resetDraftForm}>
                    Limpar tela
                  </button>
                </div>

                <div className="payment-layout">
                  <div className="panel pre-sale-list-panel">
                    <div className="entry-header">
                      <h3>Lista de pre-vendas</h3>
                      <span>{sales.length} registro(s)</span>
                    </div>
                    <div className="list compact-scroll">
                      {sales.map((sale) => (
                        <button
                          key={sale.id}
                          className={`list-card selectable ${selectedSaleId === sale.id ? 'active' : ''}`}
                          type="button"
                            onClick={() => {
                              setSelectedSaleId(sale.id);
                              setCustomerSearch('');
                              setCustomerInput('');
                              setSelectedCustomerId('');
                              setDraftVendorId('');
                              setDraftCompanyId('');
                              setDraftItems([]);
                              setProductInput('');
                              setSelectedAddProductId('');
                              setSelectedAddQuantity('1,000');
                              setSelectedAddUnitPrice('');
                          }}
                        >
                          <strong>Pre-venda #{sale.id}</strong>
                          <span>{sale.customerName ?? 'Cliente nao informado'}</span>
                          <span>{normalizeStatus(sale.status)}</span>
                          <span>{formatCurrency(sale.totalAmount)}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="payment-summary-grid">
                    <article className="summary-card emphasis">
                      <span>Pago</span>
                      <strong>{formatCurrency(saleDetails?.paymentSummary.paidAmount ?? 0)}</strong>
                    </article>
                    <article className="summary-card">
                      <span>Troco</span>
                      <strong>{formatCurrency(saleDetails?.paymentSummary.changeAmount ?? 0)}</strong>
                    </article>
                    <article className="summary-card">
                      <span>Saldo</span>
                      <strong>{formatCurrency(saleDetails?.paymentSummary.pendingAmount ?? 0)}</strong>
                    </article>
                  </div>

                  <div className="payment-box">
                    <div className="entry-header">
                      <h3>Fechamento</h3>
                      <span>Formas e valores</span>
                    </div>

                    <div className="draft-stack">
                      {draftPayments.map((payment, index) => (
                        <div key={payment.id} className="draft-row payment-row">
                          <select
                            value={payment.paymentMethodId}
                            onChange={(event) => updateDraftPayment(payment.id, 'paymentMethodId', Number(event.target.value))}
                          >
                            <option value="">Forma</option>
                            {methods.map((method) => (
                              <option key={method.id} value={method.id}>
                                {method.description}
                              </option>
                            ))}
                          </select>
                          <input
                            value={payment.amount}
                            onChange={(event) => updateDraftPayment(payment.id, 'amount', event.target.value)}
                            placeholder="Valor"
                          />
                          <input
                            value={payment.discount}
                            onChange={(event) => updateDraftPayment(payment.id, 'discount', event.target.value)}
                            placeholder="Desc."
                          />
                          <input
                            value={payment.installments}
                            onChange={(event) => updateDraftPayment(payment.id, 'installments', event.target.value)}
                            placeholder="Parc."
                          />
                          <button
                            className="ghost-button"
                            type="button"
                            onClick={() =>
                              setDraftPayments((current) =>
                                current.length === 1 ? current : current.filter((draftPayment) => draftPayment.id !== payment.id)
                              )
                            }
                            disabled={index === 0 && draftPayments.length === 1}
                          >
                            Remover
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="payment-actions">
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => setDraftPayments((current) => [...current, createDraftPayment()])}
                      >
                        Adicionar pagamento
                      </button>
                      <button
                        className="primary-button"
                        type="button"
                        onClick={() => void handleCloseSale()}
                        disabled={closingSale || !selectedSaleId}
                      >
                        {closingSale ? 'Fechando...' : 'Fechar com pagamento'}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
