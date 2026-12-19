import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createApi } from '../src/api.ts'
const api=createApi('http://127.0.0.1:5000',true)
test('registration, onboarding, refresh, returning user and logout',async()=>{
 const user={firstName:'Local',lastName:'Mobile',email:randomUUID()+'@example.com',password:randomUUID()+'Za1!'}
 const first=await api.login(user,true)
 const profile=await api.profile(first.accessToken)
 assert.equal(profile.email,user.email)
 assert.equal((await api.preferences(first.accessToken)).onboardingComplete,false)
 const done=await api.preferences(first.accessToken,{occupation:'Designer',reminderMinutes:'10'},true)
 assert.equal(done.onboardingComplete,true)
 const next=await api.refresh(first.refreshToken)
 assert.equal((await api.profile(next.accessToken)).id,profile.id)
 await assert.rejects(api.refresh(first.refreshToken))
 await api.logout(next.refreshToken)
 await assert.rejects(api.refresh(next.refreshToken))
 const returning=await api.login({email:user.email,password:user.password})
 const settings=await api.preferences(returning.accessToken)
 assert.equal(settings.onboardingComplete,true)
 assert.equal(settings.fields.occupation,'Designer')
 await api.logout(returning.refreshToken)
})
