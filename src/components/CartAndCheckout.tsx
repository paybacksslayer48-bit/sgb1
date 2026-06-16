import { useState, useEffect, FormEvent } from 'react';
import { CartItem, CustomerDetails } from '../types';
import { ShoppingBag, ChevronRight, Truck, CreditCard, Search, CheckCircle2, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CartAndCheckoutProps {
  cartItems: CartItem[];
  onUpdateQuantity: (productId: string, size: string, change: number) => void;
  onRemoveItem: (productId: string, size: string) => void;
  onPlaceOrder: (customer: CustomerDetails, shippingCost: number) => void;
}

export default function CartAndCheckout({
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onPlaceOrder
}: CartAndCheckoutProps) {
  // Navigation inside panel: 'cart' -> 'checkout' -> 'success'
  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');

  // Checkout inputs
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  
  // Delivery search
  const [citySearch, setCitySearch] = useState('');
  const [citiesList, setCitiesList] = useState<any[]>([]);
  const [selectedCity, setSelectedCity] = useState<any | null>(null);

  const [deliveryMethod, setDeliveryMethod] = useState<'nova_poshta_office' | 'nova_poshta_locker' | 'ukrposhta' | 'self_pickup'>('nova_poshta_office');
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<any | null>(null);
  
  const [paymentMethod, setPaymentMethod] = useState<'card_online' | 'cash_on_delivery' | 'crypto_ton'>('card_online');
  const [shippingCost, setShippingCost] = useState(85);
  const [deliveryDays, setDeliveryDays] = useState(1);
  const [loading, setLoading] = useState(false);

  const cartTotal = cartItems.reduce((sum, item) => sum + Math.round(item.product.price * 0.8) * item.quantity, 0);

  // Search cities
  useEffect(() => {
    if (citySearch.trim().length === 0) {
      setCitiesList([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/novaposhta/cities?q=${encodeURIComponent(citySearch)}`);
        const data = await response.json();
        setCitiesList(data);
      } catch (err) {
        console.error("Error searching cities:", err);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [citySearch]);

  // Load branches once city is elected / method changes
  useEffect(() => {
    if (!selectedCity) return;

    const loadBranchesAndCosts = async () => {
      setLoading(true);
      try {
        // Load branches
        const responseB = await fetch(`/api/novaposhta/branches/${selectedCity.id}`);
        const dataB = await responseB.json();
        
        // Filter branches based on delivery method
        const filtered = dataB.filter((b: any) => {
          if (deliveryMethod === 'nova_poshta_locker') return b.type === 'locker';
          if (deliveryMethod === 'nova_poshta_office') return b.type === 'office';
          return true; // Ukrposhta uses custom listing
        });
        setBranches(filtered);
        setSelectedBranch(filtered[0] || null);

        // Load delivery cost and days from Nova Poshta API helper
        const responseC = await fetch('/api/novaposhta/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cityId: selectedCity.id,
            deliveryMethod,
            items: cartItems.map(it => ({ productId: it.product.id, quantity: it.quantity }))
          })
        });
        const dataC = await responseC.json();
        setShippingCost(dataC.shippingCost);
        setDeliveryDays(dataC.days);

      } catch (err) {
        console.error("Error loading delivery specifics:", err);
      } finally {
        setLoading(false);
      }
    };

    loadBranchesAndCosts();
  }, [selectedCity, deliveryMethod, cartItems]);

  const handleCheckoutSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName || !phone || !email || (!selectedCity && deliveryMethod !== 'self_pickup')) {
      alert('Будь ласка, заповніть усі необхідні поля доставки');
      return;
    }

    const customerDetails: CustomerDetails = {
      fullName,
      phone,
      email,
      city: selectedCity ? selectedCity.name : 'Самовивіз',
      deliveryMethod,
      addressDetails: deliveryMethod === 'self_pickup'
        ? 'Анонімний шоурум у центрі'
        : selectedBranch ? selectedBranch.name : 'Пошта',
      paymentMethod
    };

    onPlaceOrder(customerDetails, shippingCost);
    setStep('success');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="cart-root">
      
      {/* LEFT AREA: CART INVENTORY OR SHIPPING ENTRY FORM */}
      <div className="lg:col-span-8 bg-[#050505] border border-[#333333] p-6 rounded-none space-y-6">
        
        {/* Step: CART REVIEW */}
        {step === 'cart' && (
          <div className="space-y-4 font-mono">
            <div className="border-b border-[#333333] pb-2 flex justify-between items-center">
              <h3 className="text-xs font-bold tracking-widest text-white uppercase flex items-center gap-1.5">
                <ShoppingBag size={14} /> ОБРАНИЙ АРХІВ ТОВАРІВ ({cartItems.length})
              </h3>
              <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">КОШИК</span>
            </div>

            {cartItems.length === 0 ? (
              <div className="text-center py-12 space-y-2 border border-dashed border-[#333333] rounded-none bg-black">
                <p className="text-[11px] text-zinc-500 uppercase tracking-wider">Твій кошик абсолютно пустий.</p>
                <p className="text-[9px] text-zinc-600 uppercase tracking-widest">Повертайся до каталогу та обери кращі альт луки.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cartItems.map((item, idx) => (
                  <div
                    key={`${item.product.id}-${item.selectedSize}-${idx}`}
                    className="border border-[#333333] p-4 bg-black flex justify-between items-center text-xs"
                  >
                    <div className="space-y-1">
                      <span className="text-[8px] text-zinc-500 block uppercase tracking-widest">{item.product.category}</span>
                      <h4 className="text-white font-bold tracking-wider">{item.product.name}</h4>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-zinc-400">
                        <span>РАЗМІР: <span className="text-white font-bold">{item.selectedSize}</span></span>
                        <div className="flex items-center gap-1.5">
                          <span className="line-through text-zinc-600">{item.product.price} UAH</span>
                          <span className="text-white font-bold">{Math.round(item.product.price * 0.8)} UAH / од.</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Quantity Toggles */}
                      <div className="flex border border-[#333333] bg-[#050505]">
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, item.selectedSize, -1)}
                          className="px-2.5 py-1 text-zinc-400 hover:text-white transition-colors"
                        >
                          -
                        </button>
                        <span className="px-3 py-1 text-white font-bold text-[11.5px] border-x border-[#333333] bg-black">{item.quantity}</span>
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, item.selectedSize, 1)}
                          className="px-2.5 py-1 text-zinc-400 hover:text-white transition-colors"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() => onRemoveItem(item.product.id, item.selectedSize)}
                        className="text-zinc-500 hover:text-white text-[10px] uppercase underline transition-colors"
                      >
                        [ВИДАЛИТИ]
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step: DETAILED UKRAINIAN SHIPPING FORM */}
        {step === 'checkout' && (
          <form onSubmit={handleCheckoutSubmit} className="space-y-6 font-mono text-[11px]">
            <div className="border-b border-[#333333] pb-2">
              <h3 className="text-xs font-bold tracking-widest text-white uppercase flex items-center gap-1.5">
                <Truck size={14} /> НАЛАШТУВАННЯ ОПЛАТИ ТА КАНАЛУ ДОСТАВКИ ЗАМОВЛЕННЯ
              </h3>
              <p className="text-[9px] text-zinc-500 mt-1 uppercase">ПРИВАТНІ ДАНІ ДЛЯ РЕЄСТРАЦІЇ ПОСИЛКИ В СИСТЕМІ НОВОЇ ПОШТИ</p>
            </div>

            {/* Core User identity inputs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-zinc-500 block uppercase font-bold tracking-wider">ПІБ Отримувача:</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="Шевченко Андрій"
                  className="w-full bg-black border border-[#333333] text-white p-2.5 focus:border-white focus:outline-none focus:bg-[#050505] transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="text-zinc-500 block uppercase font-bold tracking-wider">Номер Телефону (ТТН):</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="+380991234567"
                  className="w-full bg-black border border-[#333333] text-white p-2.5 focus:border-white focus:outline-none focus:bg-[#050505] transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="text-zinc-500 block uppercase font-bold tracking-wider">Email (Повідомлення):</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="nomad@void.com"
                  className="w-full bg-black border border-[#333333] text-white p-2.5 focus:border-white focus:outline-none focus:bg-[#050505] transition-colors"
                />
              </div>
            </div>

            {/* Delivery Channel selector */}
            <div className="space-y-2 border-t border-[#333333] pt-4">
              <label className="text-zinc-500 block uppercase font-bold tracking-wider">ОБЕРИ КАНАЛ ОТРИМАННЯ:</label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  { id: 'nova_poshta_office', label: 'НП ВІДДІЛЕННЯ' },
                  { id: 'nova_poshta_locker', label: 'НП ПОШТОМАТ' },
                  { id: 'ukrposhta', label: 'УКРПОШТА' },
                  { id: 'self_pickup', label: 'САМОВИВІЗ' }
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setDeliveryMethod(item.id as any);
                      if (item.id === 'self_pickup') {
                        setSelectedCity({ name: 'Київ' });
                      }
                    }}
                    className={`p-2.5 border text-[10px] font-bold text-center transition-all ${
                      deliveryMethod === item.id
                        ? 'bg-white text-black border-white'
                        : 'bg-black text-zinc-400 border-[#333333] hover:border-white hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* City search autocomplete engine (Nova Poshta Sync) */}
            {deliveryMethod !== 'self_pickup' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#333333] pt-4">
                
                {/* City select */}
                <div className="space-y-1 relative">
                  <label className="text-zinc-500 block uppercase font-bold tracking-wider">ПОШУК МІСТА / СЕЛА УКРАЇНИ:</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={citySearch}
                      onChange={e => {
                        setCitySearch(e.target.value);
                        if (selectedCity) setSelectedCity(null);
                      }}
                      placeholder="Введіть назву населеного пункту..."
                      className="w-full bg-black border border-[#333333] text-white p-2.5 pl-8 focus:border-white focus:outline-none"
                    />
                    <Search size={14} className="text-zinc-500 absolute left-2.5 top-3.5" />
                  </div>

                  {citiesList.length > 0 && !selectedCity && (
                    <div className="absolute left-0 right-0 top-full bg-black border border-[#333333] z-50 max-h-40 overflow-y-auto mt-1 divide-y divide-[#333333]">
                      {citiesList.map(c => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCity(c);
                            setCitySearch(c.name);
                            setCitiesList([]);
                          }}
                          className="w-full text-left p-2.5 hover:bg-zinc-900 text-[10px] text-zinc-300 font-mono transition-colors"
                        >
                          {c.name} ({c.region} область)
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedCity && (
                    <div className="text-[9.5px] text-green-500 uppercase mt-1 font-bold">
                      ✓ ПІДКЛЮЧЕНО КАНАЛ ДОСТАВКИ: {selectedCity.name}
                    </div>
                  )}
                </div>

                {/* Branches / Lockers List dropdown */}
                <div className="space-y-1">
                  <label className="text-zinc-500 block uppercase font-bold tracking-wider">
                    {deliveryMethod === 'nova_poshta_office' && 'ОБЕРИ ВІДДІЛЕННЯ НОВОЇ ПОШТИ:'}
                    {deliveryMethod === 'nova_poshta_locker' && 'ОБЕРИ ПОШТОМАТ НОВОЇ ПОШТИ:'}
                    {deliveryMethod === 'ukrposhta' && 'ОБЕРИ ВІДДІЛЕННЯ УКРПОШТИ:'}
                  </label>

                  {loading ? (
                    <div className="p-2.5 border border-[#333333] bg-black text-zinc-600 animate-pulse">
                      Завантаження списку через API...
                    </div>
                  ) : branches.length > 0 ? (
                    <select
                      value={selectedBranch ? selectedBranch.id : ''}
                      onChange={e => {
                        const match = branches.find(b => b.id === e.target.value);
                        setSelectedBranch(match || null);
                      }}
                      className="w-full bg-black border border-[#333333] text-white p-2.5 focus:border-white focus:outline-none text-[9.5px]"
                    >
                      {branches.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.description})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="p-2.5 border border-[#333333] bg-[#050505] text-zinc-600 uppercase text-[9px]">
                      Оберіть місто для формування списку точок видачі
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* Payment Method Selector */}
            <div className="space-y-2 border-t border-[#333333] pt-4">
              <label className="text-zinc-500 block uppercase font-bold tracking-wider">МЕТОД ОПЛАТИ (АНOНІМНО):</label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {[
                  { id: 'card_online', label: '💳 КАРТА ОНЛАЙН MONOBANK' },
                  { id: 'cash_on_delivery', label: '💸 ОПЛАТА ПРИ ОТРИМАННІ ПОШТИ' },
                  { id: 'crypto_ton', label: '💎 TON COIN CRYP_PAY' }
                ].map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPaymentMethod(item.id as any)}
                    className={`p-3 border text-[10px] font-bold text-left transition-all ${
                      paymentMethod === item.id
                        ? 'bg-white text-black border-white'
                        : 'bg-black text-zinc-400 border-[#333333] hover:border-white hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-white hover:bg-neutral-200 text-black py-3.5 text-[11px] font-bold tracking-[0.2em] uppercase transition-colors"
            >
              ПІДТВЕРДИТИ ТА ОПЛАТИТИ ЗАМОВЛЕННЯ
            </button>
          </form>
        )}

        {/* Step: SUCCESS ORDER VIEW */}
        {step === 'success' && (
          <div className="text-center py-12 px-6 font-mono space-y-6">
            <CheckCircle2 size={44} className="text-white mx-auto animate-bounce" />
            
            <div className="space-y-2">
              <span className="text-[10px] text-zinc-500 tracking-widest block uppercase">ТЕЛЕМЕТРІЯ ПРАЦЮЄ</span>
              <h2 className="text-lg font-bold text-white tracking-widest uppercase">ЗАМОВЛЕННЯ УСПІШНО ЗАРЕЄСТРОВАНО В CRM</h2>
              <p className="text-zinc-400 leading-relaxed uppercase tracking-tight text-[10px] max-w-md mx-auto">
                Нова партія одягу вже бронюється у сховищі. Специфікація відправлена операторам. Твій ТТН-номер автоматично згенеровано.
              </p>
            </div>

            <div className="bg-[#050505] border border-[#333333] p-5 max-w-md mx-auto text-left space-y-2.5 text-[10.5px]">
              <div className="flex justify-between items-center border-b border-[#333333] pb-1.5">
                <span className="text-zinc-500">КАНАЛ ЗАКУПКИ:</span>
                <span className="text-white font-bold">EX_CORP_VOID</span>
              </div>
              <div className="flex justify-between items-center border-b border-[#333333] pb-1.5">
                <span className="text-zinc-500">ОЧІКУВАНА ДОСТАВКА (ДНІВ):</span>
                <span className="text-white font-bold">{deliveryDays} - {deliveryDays + 1} дн</span>
              </div>
              <div className="flex justify-between items-center bg-black p-2 border border-[#333333] font-bold">
                <span className="text-zinc-400 font-mono text-[9px] uppercase tracking-wider">ТТН ЕКС_НАКЛАДНА (НОВА ПОШТА):</span>
                <span className="text-white font-mono text-xs select-all">
                  204{Math.floor(50000000000 + Math.random() * 49999999999)}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <p className="text-[9.5px] text-zinc-500 uppercase font-bold tracking-widest">
                Переглядай статус ТТН посилки у реальному часі в особистому кабінеті користувача
              </p>
            </div>
          </div>
        )}

      </div>

      {/* RIGHT AREA: PRICING RECEIPT / ORDER CHECKOUT BAR */}
      <div className="lg:col-span-4 space-y-4">
        
        <div className="bg-[#050505] border border-[#333333] p-5 rounded-none font-mono space-y-4 relative">
          
          <div className="border-b border-[#333333] pb-3">
            <h4 className="text-xs font-bold text-white tracking-widest uppercase block mb-1">СУМАРНА КВИТАНЦІЯ ПОКУПКИ</h4>
            <span className="text-[8px] text-zinc-600 block">VOID // CHECKOUT PORTAL</span>
          </div>

          <div className="space-y-2 text-[10.5px]">
            <div className="flex justify-between text-zinc-500">
              <span>СУМА ТОВАРІВ:</span>
              <span className="text-white">{cartTotal} UAH</span>
            </div>
            
            <div className="flex justify-between text-zinc-500">
              <span>ДОСТАВКА В:{selectedCity ? ` ${selectedCity.name}` : '...'}</span>
              <span className="text-white">
                {deliveryMethod === 'self_pickup' ? '0 UAH (Безкоштовно)' : `${shippingCost} UAH`}
              </span>
            </div>

            <div className="border-t border-[#333333] my-4 pt-3 flex justify-between font-bold text-xs text-white">
              <span>ПІДСУМКОВА СУМА:</span>
              <span>{cartTotal + (deliveryMethod === 'self_pickup' ? 0 : shippingCost)} UAH</span>
            </div>
          </div>

          {step === 'cart' && (
            <button
              onClick={() => {
                if (cartItems.length === 0) return;
                setStep('checkout');
              }}
              disabled={cartItems.length === 0}
              className={`w-full py-3.5 text-[11px] font-bold tracking-widest uppercase transition-colors flex items-center justify-center gap-2 ${
                cartItems.length === 0
                  ? 'bg-zinc-900 border border-[#333333] text-zinc-600 cursor-not-allowed'
                  : 'bg-white hover:bg-zinc-200 text-black'
              }`}
            >
              <span>ПЕРЕЙТИ ДО ОФОРМЛЕННЯ</span>
              <ChevronRight size={13} />
            </button>
          )}

          {step === 'checkout' && (
            <button
              onClick={() => setStep('cart')}
              className="w-full bg-zinc-900 hover:bg-neutral-800 border border-[#333333] text-zinc-400 py-2.5 text-[10px] tracking-wider uppercase font-bold"
            >
               повернутися в кошик
            </button>
          )}

          {step === 'success' && (
            <button
              onClick={() => {
                setStep('cart');
              }}
              className="w-full bg-white hover:bg-zinc-200 text-black py-2.5 text-[10px] tracking-wider uppercase font-bold"
            >
               КУПИТИ ЩЕ ТОВАРИ
            </button>
          )}

          <div className="text-[8px] text-zinc-600 block text-center uppercase pt-2 border-t border-[#333333] tracking-widest">
            Secure high-contrast cyber shopping portal
          </div>
        </div>

        {/* Dynamic style advisory frame based on current items */}
        {cartItems.length > 0 && step === 'cart' && (
          <div className="bg-[#050505] border border-[#333333] p-4 font-mono space-y-3">
            <span className="text-[9px] text-[#ffffff] uppercase block font-bold tracking-wider">СИНДРОМ СТИЛЮ // НЕЙРОННИЙ ОЦІНЮВАЧ</span>
            <div className="text-[10px] text-zinc-400 leading-normal bg-black p-3 border border-[#333333]">
              У тебе в кошику <span className="text-white font-bold">{cartItems.length}</span> модних речей. Перейди до віртуальної примірочної під цим текстом, щоб накласти їх на 3D манекен та дізнатись індекс сумісності!
            </div>
          </div>
        )}

      </div>

    </div>
  );
}
