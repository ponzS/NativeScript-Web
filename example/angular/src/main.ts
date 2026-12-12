import { Component, NO_ERRORS_SCHEMA, provideZonelessChangeDetection } from '@angular/core'
import { bootstrapApplication, runNativeScriptAngularApp } from '@nativescript/angular'

@Component({
  selector: 'ns-app',
  schemas: [NO_ERRORS_SCHEMA],
  template: `
    <Page [actionBarHidden]="true">
      <ScrollView class="canvas">
        <StackLayout class="controls">
          <Label class="framework" text="Angular"></Label>
          <Label class="title" text="Native controls"></Label>
          <StackLayout class="group">
            <Label class="heading" text="TextField"></Label>
            <TextField hint="Enter a name" [text]="name" (textChange)="name = $any($event).value"></TextField>
            <Label class="result" [text]="'Hello, ' + (name || 'world') + '!'"></Label>
          </StackLayout>
          <GridLayout class="group" columns="*,auto">
            <Label class="heading" [text]="enabled ? 'Switch · On' : 'Switch · Off'"></Label>
            <Switch col="1" [checked]="enabled" (checkedChange)="enabled = $any($event).value"></Switch>
          </GridLayout>
          <StackLayout class="group">
            <Label class="heading" [text]="'Slider · ' + level + '%'"></Label>
            <Slider
              [value]="level"
              [isEnabled]="enabled"
              (valueChange)="setLevel($any($event).value)"
            ></Slider>
            <Progress [value]="level"></Progress>
            <Label class="result" text="Progress follows the slider."></Label>
          </StackLayout>
          <StackLayout class="group">
            <Label class="heading" [text]="'Button · Taps: ' + count"></Label>
            <GridLayout class="actions" columns="*,12,*">
              <Button text="Tap me" [isEnabled]="enabled" (tap)="count = count + 1"></Button>
              <Button col="2" text="Reset" (tap)="reset()"></Button>
            </GridLayout>
          </StackLayout>
        </StackLayout>
      </ScrollView>
    </Page>
  `,
})
export class AppComponent {
  name = ''
  enabled = true
  level = 40
  count = 0
  setLevel(value: number) {
    this.level = Math.round(value)
  }
  reset() {
    this.name = ''
    this.enabled = true
    this.level = 40
    this.count = 0
  }
}

runNativeScriptAngularApp({
  appModuleBootstrap: () =>
    bootstrapApplication(AppComponent, { providers: [provideZonelessChangeDetection()] }),
})
