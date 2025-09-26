import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView } from 'react-native';
import { NativeBaseProvider, Box, Heading, VStack, Input, Button, Center, Text, HStack, IconButton, Icon, FlatList, Spinner, Modal, FormControl, Select } from 'native-base';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API = 'http://localhost:4000'; // change to 10.0.2.2 for Android emulator if needed

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const doLogin = async () => {
    setLoading(true);
    try {
      const res = await fetch(API + '/auth', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ email, password }) });
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || 'Login failed');
        setLoading(false);
        return;
      }
      const data = await res.json();
      await AsyncStorage.setItem('token', data.token);
      await AsyncStorage.setItem('role', data.role);
      await AsyncStorage.setItem('name', data.name);
      onLogin({ token: data.token, role: data.role, name: data.name });
    } catch (e) {
      console.error(e);
      alert('Erro ao conectar ao backend');
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
    >
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <Box w="100%" maxW="400px" alignSelf="center">
            <Heading mb={6}>Entrar</Heading>
            <VStack space={3}>
              <FormControl>
                <FormControl.Label>Email</FormControl.Label>
                <Input value={email} onChangeText={setEmail} keyboardType="email-address" />
              </FormControl>
              <FormControl>
                <FormControl.Label>Senha</FormControl.Label>
                <Input value={password} onChangeText={setPassword} type="password" />
              </FormControl>
              <Button mt={2} onPress={doLogin} isLoading={loading}>Login</Button>
            </VStack>
          </Box>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function UsersArea({ token, role, onLogout }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name:'', email:'', access_level:'Visualização', password:'' });

  const headers = { 'Content-Type':'application/json', 'Authorization': 'Bearer ' + token };

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(API + '/users', { headers });
      const data = await res.json();
      setUsers(data);
    } catch (e) {
      console.error(e);
      alert('Erro ao carregar usuários');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ name:'', email:'', access_level:'Visualização', password:'' });
    setShowModal(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({ name:u.name, email:u.email, access_level:u.access_level, password:'' });
    setShowModal(true);
  };

  const save = async () => {
    try {
      if (editing) {
        await fetch(API + '/users/' + editing.id, { method:'PUT', headers, body:JSON.stringify(form) });
      } else {
        await fetch(API + '/users', { method:'POST', headers, body:JSON.stringify(form) });
      }
      setShowModal(false);
      load();
    } catch (e) {
      console.error(e);
      alert('Erro ao salvar');
    }
  };

  const remove = async (id) => {
    try {
      await fetch(API + '/users/' + id, { method:'DELETE', headers });
      load();
    } catch (e) {
      console.error(e);
      alert('Erro ao remover');
    }
  };

  const canCreate = role === 'Administrador';
  const canEdit = role === 'Administrador' || role === 'Gerencial';
  const canDelete = role === 'Administrador';

  return (
    <Box flex={1} safeAreaTop p={4}>
      <HStack justifyContent="space-between" alignItems="center" mb={3}>
        <Heading size="md">Usuários</Heading>
        <HStack space={2} alignItems="center">
          <Text>{role}</Text>
          <Button variant="ghost" onPress={onLogout}>Logout</Button>
        </HStack>
      </HStack>

      <Button onPress={openCreate} mb={3} isDisabled={!canCreate}>Criar Usuário</Button>

      {loading ? <Spinner /> : (
        <FlatList
          data={users}
          keyExtractor={item => String(item.id)}
          renderItem={({item}) => (
            <Box borderWidth={1} borderRadius="md" p={3} mb={3}>
              <HStack justifyContent="space-between" alignItems="center">
                <Box>
                  <Text bold fontSize="md">{item.name}</Text>
                  <Text>{item.email}</Text>
                  <Text italic>{item.access_level}</Text>
                </Box>
                <HStack>
                  <Button mr={2} onPress={() => openEdit(item)} isDisabled={!canEdit}>Editar</Button>
                  <Button colorScheme="danger" onPress={() => remove(item.id)} isDisabled={!canDelete}>Remover</Button>
                </HStack>
              </HStack>
            </Box>
          )}
        />
      )}

      <Modal isOpen={showModal} onClose={() => setShowModal(false)}>
        <Modal.Content>
          <Modal.CloseButton />
          <Modal.Header>{editing ? 'Editar Usuário' : 'Criar Usuário'}</Modal.Header>
          <Modal.Body>
            <VStack space={3}>
              <FormControl>
                <FormControl.Label>Nome</FormControl.Label>
                <Input value={form.name} onChangeText={v => setForm({...form, name:v})} />
              </FormControl>
              <FormControl>
                <FormControl.Label>Email</FormControl.Label>
                <Input value={form.email} onChangeText={v => setForm({...form, email:v})} keyboardType="email-address" />
              </FormControl>
              <FormControl>
                <FormControl.Label>Nível de Acesso</FormControl.Label>
                <Select selectedValue={form.access_level} onValueChange={v => setForm({...form, access_level:v})}>
                  <Select.Item label="Administrador" value="Administrador" />
                  <Select.Item label="Gerencial" value="Gerencial" />
                  <Select.Item label="Visualização" value="Visualização" />
                </Select>
              </FormControl>
              <FormControl>
                <FormControl.Label>Senha (opcional)</FormControl.Label>
                <Input value={form.password} onChangeText={v => setForm({...form, password:v})} type="password" />
              </FormControl>
            </VStack>
          </Modal.Body>
          <Modal.Footer>
            <Button onPress={save}>Salvar</Button>
          </Modal.Footer>
        </Modal.Content>
      </Modal>
    </Box>
  );
}

export default function App() {
  const [state, setState] = useState({ ready:false, token:null, role:null, name:null });

  useEffect(() => {
    (async () => {
      const token = await AsyncStorage.getItem('token');
      const role = await AsyncStorage.getItem('role');
      const name = await AsyncStorage.getItem('name');
      if (token && role) setState({ ready:true, token, role, name });
      else setState(s => ({...s, ready:true}));
    })();
  }, []);

  const handleLogin = ({ token, role, name }) => {
    setState({ ready:true, token, role, name });
  };

  const handleLogout = async () => {
    await AsyncStorage.removeItem('token');
    await AsyncStorage.removeItem('role');
    await AsyncStorage.removeItem('name');
    setState({ ready:true, token:null, role:null, name:null });
  };

  if (!state.ready) return <NativeBaseProvider><Center flex={1}><Spinner /></Center></NativeBaseProvider>;

  return (
    <NativeBaseProvider>
      {state.token ? <UsersArea token={state.token} role={state.role} onLogout={handleLogout} /> : <Login onLogin={handleLogin} />}
    </NativeBaseProvider>
  );
}
