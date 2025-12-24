import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { supabase } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

export default function NoteUploadScreen() {
    const [file, setFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
    const [uploading, setUploading] = useState(false);
    const { user } = useAuth();

    const navigation = useNavigation<NativeStackNavigationProp<any>>();

    const pickDocument = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ['application/pdf', 'text/plain'],
                copyToCacheDirectory: true,
            });

            if (result.canceled) return;

            setFile(result.assets[0]);
        } catch (err) {
            console.log('Error picking document:', err);
        }
    };

    const uploadNote = async () => {
        if (!file || !user) return;
        setUploading(true);

        try {
            const formData = new FormData();
            formData.append('file', {
                uri: file.uri,
                name: file.name,
                type: file.mimeType || 'application/octet-stream',
            } as any);

            // Remove special characters to avoid issues
            const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
            const fileName = `${user.id}/${Date.now()}_${sanitizedFileName}`;

            const { data, error } = await supabase.storage
                .from('notes')
                .upload(fileName, formData, {
                    contentType: file.mimeType ?? undefined,
                    upsert: false
                });

            if (error) throw error;

            Alert.alert(
                'Success',
                'Note uploaded successfully!',
                [
                    {
                        text: 'OK',
                        onPress: () => {
                            setFile(null);
                            navigation.navigate('Library');
                        }
                    }
                ]
            );

        } catch (error: any) {
            console.log('Upload error:', error);
            if (error.message.includes('bucket not found') || error.error === 'Bucket not found') {
                Alert.alert('Configuration Error', 'The "notes" storage bucket is missing in Supabase. Please create a public bucket named "notes".');
            } else {
                Alert.alert('Error', error.message || 'Failed to resize upload note.');
            }
        } finally {
            setUploading(false);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Upload Note</Text>

            <TouchableOpacity style={styles.pickButton} onPress={pickDocument}>
                <Text style={styles.buttonText}>Select Document (PDF/Text)</Text>
            </TouchableOpacity>

            {file && (
                <View style={styles.fileInfo}>
                    <Text style={styles.fileName}>Selected: {file.name}</Text>
                    <Text style={styles.fileSize}>Size: {(file.size ? file.size / 1024 : 0).toFixed(2)} KB</Text>
                </View>
            )}

            {file && (
                <TouchableOpacity
                    style={[styles.uploadButton, uploading && styles.disabledButton]}
                    onPress={uploadNote}
                    disabled={uploading}
                >
                    {uploading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={styles.buttonText}>Upload Note</Text>
                    )}
                </TouchableOpacity>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 30,
    },
    pickButton: {
        backgroundColor: '#5856D6',
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 8,
        marginBottom: 20,
    },
    uploadButton: {
        backgroundColor: '#34C759',
        paddingHorizontal: 30,
        paddingVertical: 12,
        borderRadius: 8,
        marginTop: 20,
    },
    disabledButton: {
        opacity: 0.7,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    fileInfo: {
        alignItems: 'center',
        marginVertical: 10,
    },
    fileName: {
        fontSize: 16,
        marginBottom: 5,
    },
    fileSize: {
        fontSize: 14,
        color: '#666',
    },
});
