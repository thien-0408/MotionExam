import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Alert,FlatList,Image,Pressable,StyleSheet,Text,TextInput,View,} from 'react-native';
import axios from 'axios';
import {collection,deleteDoc,doc,getDocs,getFirestore,query,updateDoc,where,writeBatch,} from '@react-native-firebase/firestore';

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  image: string;
};

const PRODUCTS_URL = 'https://files.eiu.io.vn/products_exam_1000.json';
const PRODUCTS_COLLECTION = 'products';
const getDb = () => getFirestore();

function toProduct(raw: any): Product {
  const id = raw?.id ?? raw?.productId ?? raw?.sku;
  if (id === undefined || id === null || String(id).trim() === '') {
    throw new Error('A product is missing id. Import process stopped!');
  }
  const price = Number(raw.price);
  const stock = Number(raw.stock);
  if (!Number.isFinite(price) || !Number.isFinite(stock)) {
    throw new Error(`Product ${String(id)} has an invalid price or stock value.`);
  }
  return {
    ...raw,
    id: String(id),
    name: String(raw.name ?? raw.title ?? 'Unnamed product'),
    category: String(raw.category ?? 'Uncategorized'),
    price,
    stock,
    image: String(raw.image ?? raw.imageUrl ?? raw.thumbnail ?? ''),
  };
}

function productArray(payload: any): any[] {
  const result = Array.isArray(payload) ? payload : payload?.products ?? payload?.data ?? payload?.items;
  if (!Array.isArray(result)) throw new Error('The downloaded JSON does not contain a product array.');
  return result;
}

function numberLabel(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export default function ProductManagerScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>(['All']);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [downloadedCount, setDownloadedCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Import the product catalog or load existing Firestore data');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');

  const loadProducts = useCallback(async (selectedCategory = category) => {
    const db = getDb();
    const productsRef = collection(db, PRODUCTS_COLLECTION);
    const result = selectedCategory === 'All'
      ? await getDocs(productsRef)
      : await getDocs(query(productsRef, where('category', '==', selectedCategory)));
    const rows = result.docs.map(snapshot => toProduct({id: snapshot.id, ...snapshot.data()}));
    setProducts(rows);
    if (selectedCategory === 'All') {
      setCategoryOptions(['All', ...new Set(rows.map(item => item.category))]);
    }
    setStatus(`Showing ${rows.length} product${rows.length === 1 ? '' : 's'} from Firestore`);
  }, [category]);

  useEffect(() => {
    let active = true;
    setBusy(true);
    loadProducts(category)
      .catch(error => {
        if (active) setStatus(`Firestore error: ${error?.message ?? 'Unable to load products'}`);
      })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [category, loadProducts]);

  const importProducts = async () => {
    setBusy(true);
    setStatus('Downloading product catalogâ€¦');
    try {
      const response = await axios.get(PRODUCTS_URL, {timeout: 30000});
      const received = productArray(response.data);
      setDownloadedCount(received.length);
      const normalized = received.map(toProduct);
      if (normalized.length === 0) throw new Error('The product catalog is empty.');
      for (let start = 0; start < normalized.length; start += 400) {
        const batch = writeBatch(getDb());
        normalized.slice(start, start + 400).forEach(({id, ...data}) => {
          batch.set(doc(getDb(), PRODUCTS_COLLECTION, id), data);
        });
        await batch.commit();
      }
      setCategory('All');
      await loadProducts('All');
      setStatus(`Downloaded ${normalized.length} products and imported them to Firestore`);
    } catch (error: any) {
      const message = error?.message ?? 'Unable to download or import products.';
      setStatus(`Import failed: ${message}`);
      Alert.alert('Import failed', message);
    } finally {
      setBusy(false);
    }
  };

  const selectCategory = (nextCategory: string) => {
    setCategory(nextCategory);
    setSearch('');
  };

  const beginEdit = (product: Product) => {
    setEditingProduct(product);
    setEditPrice(String(product.price));
    setEditStock(String(product.stock));
  };

  const saveEdit = async () => {
    const price = Number(editPrice);
    const stock = Number(editStock);
    if (!editPrice.trim() || !editStock.trim() || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0) {
      Alert.alert('Invalid values', 'Price must be at least 0 and stock must be a non-negative whole number.');
      return;
    }
    if (!editingProduct) return;
    try {
      await updateDoc(doc(getDb(), PRODUCTS_COLLECTION, editingProduct.id), {price, stock});
      setEditingProduct(null);
      await loadProducts();
      setStatus(`${editingProduct.name} was updated`);
    } catch (error: any) {
      Alert.alert('Update failed', error?.message ?? 'Could not update this product.');
    }
  };

  const confirmDelete = (product: Product) => Alert.alert(
    'Delete product?',
    `Delete â€œ${product.name}â€ from Firestore? This cannot be undone.`,
    [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await deleteDoc(doc(getDb(), PRODUCTS_COLLECTION, product.id));
          await loadProducts();
          setStatus(`${product.name} was deleted`);
        } catch (error: any) {
          Alert.alert('Delete failed', error?.message ?? 'Could not delete this product.');
        }
      }},
    ],
  );

  const filteredProducts = useMemo(
    () => products.filter(product => product.name.includes(search)),
    [products, search],
  );

  const renderProduct = ({item}: {item: Product}) => (
    <View style={styles.productCard}>
      {item.image ? <Image source={{uri: item.image}} style={styles.productImage} /> : null}
      <View style={styles.productInfo}>
        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.categoryText}>{item.category}</Text>
        <Text>Price: ${numberLabel(item.price)}  |  Stock: {numberLabel(item.stock)}</Text>
        <View style={styles.productActions}>
          <Pressable onPress={() => beginEdit(item)}><Text style={styles.actionText}>Edit</Text></Pressable>
          <Pressable onPress={() => confirmDelete(item)}><Text style={styles.actionText}>Delete</Text></Pressable>
        </View>
      </View>
    </View>
  );

  return <View style={styles.screen}>
    <View style={styles.controls}>
      <Pressable disabled={busy} onPress={importProducts} style={styles.button}>
        <Text>{busy ? 'Please waitâ€¦' : 'Import products'}</Text>
      </Pressable>
      <Text style={styles.status}>{downloadedCount === null ? status : `Received ${downloadedCount} products. ${status}`}</Text>
      <TextInput value={search} onChangeText={setSearch} placeholder="Search by name" style={styles.input} />
      <View style={styles.categories}>
        {categoryOptions.map(item => <Pressable key={item} onPress={() => selectCategory(item)} style={styles.categoryButton}><Text style={category === item ? styles.selectedCategory : undefined}>{item}</Text></Pressable>)}
      </View>
    </View>
    {editingProduct && <View style={styles.editPanel}>
      <Text>Edit {editingProduct.name}</Text>
      <TextInput keyboardType="decimal-pad" value={editPrice} onChangeText={setEditPrice} placeholder="Price" style={styles.input} />
      <TextInput keyboardType="number-pad" value={editStock} onChangeText={setEditStock} placeholder="Stock" style={styles.input} />
      <View style={styles.productActions}>
        <Pressable onPress={saveEdit}><Text style={styles.actionText}>Save</Text></Pressable>
        <Pressable onPress={() => setEditingProduct(null)}><Text>Cancel</Text></Pressable>
      </View>
    </View>}
    <FlatList
      data={filteredProducts}
      keyExtractor={item => item.id}
      renderItem={renderProduct}
      contentContainerStyle={styles.productList}
      ListEmptyComponent={<View style={styles.empty}><Text>No products found.</Text><Pressable onPress={() => loadProducts().catch(error => setStatus(`Firestore error: ${error.message}`))}><Text style={styles.actionText}>Load from Firestore</Text></Pressable></View>}
    />
  </View>;
}

const styles = StyleSheet.create({
  screen: {flex: 1},
  controls: {padding: 12},
  button: {padding: 10, backgroundColor: '#eee'},
  status: {marginVertical: 8, fontSize: 12},
  input: {height: 40, marginVertical: 4, paddingHorizontal: 8, borderWidth: 1, borderColor: '#ccc'},
  categories: {flexDirection: 'row', flexWrap: 'wrap'},
  categoryButton: {padding: 8},
  selectedCategory: {fontWeight: 'bold'},
  editPanel: {padding: 12, borderBottomWidth: 1, borderColor: '#ccc'},
  productList: {paddingHorizontal: 12},
  productCard: {flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#ddd'},
  productImage: {width: 60, height: 60, marginRight: 8},
  productInfo: {flex: 1},
  productName: {fontWeight: 'bold'},
  categoryText: {fontSize: 12},
  productActions: {flexDirection: 'row', gap: 16, marginTop: 4},
  actionText: {color: '#2457c5'},
  empty: {alignItems: 'center', padding: 24},
});
